#if canImport(VerkadaPassSDK)
import Combine
import Foundation
import VerkadaPassSDK
#if SWIFT_PACKAGE
import VerkadaPassCore
#endif

/// The only file that imports the Verkada SDK (ADR-0003).
final class VerkadaPassSdkAdapter: PassSdk {
    private let sdk = VerkadaPass.shared
    private var lockStateSubscriptions: [AnyCancellable] = []
    private var logSubscription: AnyCancellable?

    var onLockState: ((String, PassLockState) -> Void)?
    var isLinked: Bool { true }
    var isConfigured: Bool { sdk.isConfigured }

    var bluetoothPermission: PassPermission {
        .from(authorized: sdk.bluetoothService.authorized, notAsked: sdk.bluetoothService.authorizationNotAsked)
    }

    var locationPermission: PassPermission {
        .from(authorized: sdk.locationService.authorized, notAsked: sdk.locationService.authorizationNotAsked)
    }

    func generateChallenge() throws -> String { sdk.generateChallenge() }

    func configure(sdkToken: String, clientId: String, region: PassRegion, verboseLogging: Bool) async throws {
        logSubscription = verboseLogging ? sdk.logger.log.sink { NSLog("VerkadaPassSDK %@", $0.message) } : nil
        let shard = try Self.shard(region)
        do {
            try await sdk.configure(with: sdkToken, clientID: clientId, shard: shard)
        } catch {
            throw Self.map(error)
        }
    }

    @MainActor
    func fetchDoors() async throws -> [PassDoor] {
        let sections: [DoorSection]
        do {
            sections = try await sdk.fetchDevices()
        } catch {
            throw Self.map(error)
        }
        let rows = sections.flatMap { section in section.rows.map { (section, $0) } }
        lockStateSubscriptions = rows.map { _, row in
            row.$lockState.dropFirst().sink { [weak self] state in
                switch state {
                case .locked: self?.onLockState?(row.entityID, .locked)
                case .unlocking: self?.onLockState?(row.entityID, .unlocking)
                case .unlocked(let interval): self?.onLockState?(row.entityID, .unlocked(seconds: Int(interval.rounded())))
                @unknown default: break
                }
            }
        }
        return rows.map(Self.door)
    }

    func requestBluetoothPermission() async { await ask(sdk.bluetoothService) }
    func requestLocationPermission() async { await ask(sdk.locationService) }

    func startBluetooth() throws { sdk.bluetoothService.start() }
    func stopBluetooth() throws { sdk.bluetoothService.stop() }

    func startLocation() {
        sdk.locationService.startLocating()
        sdk.locationService.startMonitoring()
    }

    /// The SDK has no call that undoes startLocating().
    func stopLocation() { sdk.locationService.stopMonitoring() }

    @MainActor
    func unlock(_ handle: AnyObject) async throws -> Int? {
        guard let row = handle as? DoorRow else {
            throw PassError(.doorNotFound, "The door row is not from the Verkada SDK.")
        }
        do {
            return try await sdk.unlock(row)
        } catch {
            throw Self.map(error)
        }
    }

    func clearConfiguration() throws {
        lockStateSubscriptions = []
        logSubscription = nil
        sdk.clearConfiguration()
    }

    // MARK: - Mapping

    /// SDK 0.5.3 has no GOV region, and its Ohio address was replaced in 1.0.1 (ADR-0007).
    private static func shard(_ region: PassRegion) throws -> Shard {
        switch region {
        case .us: return .us
        case .eu: return .eu
        case .au: return .au
        #if VERKADA_PASS_SDK_1
        case .ohio: return .usOhio
        case .gov: return .gov
        #else
        case .ohio, .gov:
            throw PassError(.invalidRegion, "This region needs Verkada SDK 1.x, so an iOS build with Swift 6.3 or later (MABS 13).")
        #endif
        }
    }

    private static func door(_ section: DoorSection, _ row: DoorRow) -> PassDoor {
        let kind: PassDoor.Kind
        let buildingId: String?
        let floorId: String?
        switch row.entity {
        case .elevator(let elevator):
            (kind, buildingId, floorId) = (.elevator, elevator.buildingID, nil)
        case .door(let door):
            (kind, buildingId, floorId) = (.door, section.building?.id, door.floorID)
        @unknown default:
            (kind, buildingId, floorId) = (.door, section.building?.id, nil)
        }
        return PassDoor(
            id: row.entityID, name: row.name, kind: kind, sectionName: section.name,
            buildingId: buildingId, floorId: floorId, imageUrl: row.imageURLRequest?.url?.absoluteString, handle: row
        )
    }

    private static func map(_ error: Error) -> PassError {
        if let unlockError = error as? UnlockError {
            switch unlockError {
            case .unlockIsInProgress: return PassError(.unlockInProgress, unlockError.message)
            case .noScheduledAccess: return PassError(.noScheduledAccess, unlockError.message)
            case .noLocationPermission: return PassError(.noLocationPermission, unlockError.message)
            case .outsideGeofenceRegion: return PassError(.outsideGeofenceRegion, unlockError.message)
            case .noBuildingGeofenceRegion: return PassError(.noBuildingGeofenceRegion, unlockError.message)
            case .apiError(let inner): return map(inner)
            @unknown default: return PassError(.upstreamRejected, unlockError.message)
            }
        }
        if let apiError = error as? APIError {
            return ErrorMapping.api(isTokenExpired: apiError.isTokenExpired, isMissingVerifier: apiError.id == .noVerifier, message: apiError.message)
        }
        if let httpError = error as? HTTPError { return ErrorMapping.http(status: httpError.statusCode) }
        return ErrorMapping.other(error)
    }

    /// askPermission() returns before the worker answers, so wait for the status to settle.
    private func ask(_ service: any PermissionGranting) async {
        await MainActor.run { service.askPermission() }
        for _ in 0..<240 where service.authorizationNotAsked {
            try? await Task.sleep(nanoseconds: 250_000_000)
        }
    }
}
#endif
