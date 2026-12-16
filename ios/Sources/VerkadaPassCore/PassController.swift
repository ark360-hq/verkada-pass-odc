import Foundation

/// Remembers that this install has fetched doors once (SPEC-0003-R11).
public protocol FetchMarker: AnyObject {
    var hasFetched: Bool { get set }
}

public final class MemoryFetchMarker: FetchMarker {
    public var hasFetched = false
    public init() {}
}

/// Plugin logic above the SDK interface (SPEC-0003). Every method returns the JavaScript result shape.
public final class PassController: @unchecked Sendable {
    public typealias Result = [String: Any]

    private let sdk: PassSdk
    private let marker: FetchMarker
    private let emit: (String, Result) -> Void
    private let log: (String) -> Void

    private let lock = NSLock()
    private var doors: [String: PassDoor] = [:]
    private var bleState = "stopped"
    private var lastError: PassError?

    public init(sdk: PassSdk, marker: FetchMarker, emit: @escaping (String, Result) -> Void, log: @escaping (String) -> Void) {
        self.sdk = sdk
        self.marker = marker
        self.emit = emit
        self.log = log
        sdk.onLockState = { doorId, state in
            switch state {
            case .locked: emit("LockStateChanged", ["DoorId": doorId, "State": "locked"])
            case .unlocking: emit("LockStateChanged", ["DoorId": doorId, "State": "unlocking"])
            case .unlocked(let seconds): emit("LockStateChanged", ["DoorId": doorId, "State": "unlocked", "DurationSeconds": seconds])
            }
        }
    }

    /// Called from the plugin's load(). Resumes Bluetooth for a phone that is already configured (R23).
    public func handleLaunch() {
        guard sdk.isLinked, sdk.isConfigured, sdk.bluetoothPermission == .granted else { return }
        do {
            try startServices()
        } catch {
            let failure = record("Launch", error)
            emit("Error", ["Code": failure.code.rawValue, "Message": failure.message])
        }
    }

    public func generateChallenge() -> Result {
        do {
            return ["Success": true, "CodeChallenge": try sdk.generateChallenge()]
        } catch {
            return fail("GenerateChallenge", error)
        }
    }

    public func configure(sdkToken: String?, clientId: String?, region: String?, verboseLogging: Bool) async -> Result {
        guard let sdkToken, !sdkToken.isEmpty, let clientId, !clientId.isEmpty else {
            return fail("Configure", PassError(.invalidArgument, "SdkToken and ClientId are required."))
        }
        guard let passRegion = PassRegion(rawValue: region ?? "") else {
            return fail("Configure", PassError(.invalidRegion, "Region must be US, OHIO, EU, AU or GOV."))
        }
        do {
            try await sdk.configure(sdkToken: sdkToken, clientId: clientId, region: passRegion, verboseLogging: verboseLogging)
            log("Configure Success")
            return ["Success": true]
        } catch {
            return fail("Configure", error)
        }
    }

    public func isConfigured() -> Result {
        ["Success": true, "IsConfigured": sdk.isConfigured]
    }

    public func fetchDoors() async -> Result {
        let empty: Result = ["Doors": [Result](), "Stale": false]
        do {
            try requireConfigured()
            let fetched = try await sdk.fetchDoors()
            locked { doors = Dictionary(fetched.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first }) }
            marker.hasFetched = true
            return ["Success": true, "Doors": fetched.map(Self.json), "Stale": false]
        } catch {
            return fail("FetchDoors", error, extra: empty)
        }
    }

    public func requestPermissions(bluetooth: Bool, location: Bool) async -> Result {
        if bluetooth, sdk.bluetoothPermission == .prompt { await sdk.requestBluetoothPermission() }
        if location, sdk.locationPermission == .prompt { await sdk.requestLocationPermission() }
        return permissionStatus()
    }

    public func permissionStatus() -> Result {
        [
            "Success": true,
            "BluetoothStatus": sdk.bluetoothPermission.rawValue,
            "LocationStatus": sdk.locationPermission.rawValue,
            "NotificationStatus": PassPermission.notApplicable.rawValue,
        ]
    }

    public func startBle() -> Result {
        do {
            try requireLinked()
            guard sdk.bluetoothPermission == .granted else {
                setBleState("unauthorised")
                throw PassError(.permissionDenied, "Bluetooth permission is not granted.")
            }
            try requireConfigured()
            guard marker.hasFetched else {
                throw PassError(.notReady, "Call FetchDoors before StartBle.")
            }
            try startServices()
            return ["Success": true]
        } catch {
            return fail("StartBle", error)
        }
    }

    public func stopBle() -> Result {
        do {
            try sdk.stopBluetooth()
            sdk.stopLocation()
            setBleState("stopped")
            return ["Success": true]
        } catch {
            return fail("StopBle", error)
        }
    }

    public func remoteUnlock(doorId: String?) async -> Result {
        guard let doorId, !doorId.isEmpty else {
            return fail("RemoteUnlock", PassError(.invalidArgument, "DoorId is required."))
        }
        do {
            try requireConfigured()
            guard let door = locked({ doors[doorId] }) else {
                throw PassError(.doorNotFound, "DoorId is not in the last fetched list. Call FetchDoors first.")
            }
            var result: Result = ["Success": true]
            if let seconds = try await sdk.unlock(door.handle) { result["DurationSeconds"] = seconds }
            log("RemoteUnlock Success")
            return result
        } catch {
            return fail("RemoteUnlock", error)
        }
    }

    public func clearConfiguration() -> Result {
        do {
            try requireLinked()
            // The SDK stops Bluetooth and location monitoring itself (R07).
            try sdk.clearConfiguration()
            setBleState("stopped")
            locked { doors = [:] }
            marker.hasFetched = false
            log("ClearConfiguration Success")
            return ["Success": true]
        } catch {
            return fail("ClearConfiguration", error)
        }
    }

    public func state() -> Result {
        let (ble, error) = locked { (bleState, lastError) }
        var result: Result = ["Success": true, "BleState": ble, "IsConfigured": sdk.isConfigured, "SdkLinked": sdk.isLinked]
        if let error {
            result["LastErrorCode"] = error.code.rawValue
            result["LastErrorMessage"] = error.message
        }
        return result
    }

    // MARK: - Helpers

    private func startServices() throws {
        setBleState("starting")
        do {
            try sdk.startBluetooth()
        } catch {
            setBleState("stopped")
            throw error
        }
        if sdk.locationPermission == .granted { sdk.startLocation() }
        setBleState("running")
    }

    private func requireLinked() throws {
        if !sdk.isLinked { throw PassError(.sdkUnavailable, "The Verkada Pass SDK is not linked into this build.") }
    }

    private func requireConfigured() throws {
        try requireLinked()
        if !sdk.isConfigured { throw PassError(.notConfigured, "Configure has not been called.") }
    }

    private func setBleState(_ state: String) {
        let changed: Bool = locked {
            defer { bleState = state }
            return bleState != state
        }
        if changed { emit("BleStateChanged", ["State": state]) }
    }

    private func record(_ action: String, _ error: Error) -> PassError {
        let failure = ErrorMapping.other(error)
        locked { lastError = failure }
        log("\(action) \(failure.code.rawValue)")
        if failure.code == .authExpired { emit("AuthExpired", [:]) }
        return failure
    }

    private func fail(_ action: String, _ error: Error, extra: Result = [:]) -> Result {
        let failure = record(action, error)
        var result = extra
        result["Success"] = false
        result["ErrorCode"] = failure.code.rawValue
        result["ErrorMessage"] = failure.message
        if let status = failure.httpStatus { result["HttpStatus"] = status }
        return result
    }

    private func locked<T>(_ body: () -> T) -> T {
        lock.lock()
        defer { lock.unlock() }
        return body()
    }

    private static func json(_ door: PassDoor) -> Result {
        var result: Result = ["Id": door.id, "Name": door.name, "Type": door.kind.rawValue, "SectionName": door.sectionName]
        if let value = door.buildingId { result["BuildingId"] = value }
        if let value = door.floorId { result["FloorId"] = value }
        if let value = door.imageUrl { result["ImageUrl"] = value }
        return result
    }
}
