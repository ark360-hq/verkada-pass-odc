import Foundation

public enum PassRegion: String, CaseIterable {
    case us = "US"
    case ohio = "OHIO"
    case eu = "EU"
    case au = "AU"
    case gov = "GOV"
}

public enum PassPermission: String {
    case granted, denied, prompt, restricted, notApplicable

    /// The SDK reports denied and restricted as one flag, so both read as denied.
    public static func from(authorized: Bool, notAsked: Bool) -> PassPermission {
        if authorized { return .granted }
        return notAsked ? .prompt : .denied
    }
}

public enum PassLockState: Equatable {
    case locked
    case unlocking
    case unlocked(seconds: Int)
}

public struct PassDoor {
    public enum Kind: String { case door, elevator }

    public let id: String
    public let name: String
    public let kind: Kind
    public let sectionName: String
    public let buildingId: String?
    public let floorId: String?
    public let imageUrl: String?
    /// The SDK's own row object. Unlock needs it back.
    public let handle: AnyObject

    public init(id: String, name: String, kind: Kind, sectionName: String, buildingId: String?, floorId: String?, imageUrl: String?, handle: AnyObject) {
        self.id = id
        self.name = name
        self.kind = kind
        self.sectionName = sectionName
        self.buildingId = buildingId
        self.floorId = floorId
        self.imageUrl = imageUrl
        self.handle = handle
    }
}

/// Everything the plugin needs from the Verkada SDK (ADR-0003). Failures are thrown as `PassError`.
/// On the main thread, where load() creates the SDK and its Bluetooth and location managers (R29).
@MainActor
public protocol PassSdk: AnyObject {
    var isLinked: Bool { get }
    var isConfigured: Bool { get }
    var bluetoothPermission: PassPermission { get }
    var locationPermission: PassPermission { get }
    var onLockState: ((_ doorId: String, _ state: PassLockState) -> Void)? { get set }

    func generateChallenge() throws -> String
    func configure(sdkToken: String, clientId: String, region: PassRegion, verboseLogging: Bool) async throws
    func fetchDoors() async throws -> [PassDoor]
    func requestBluetoothPermission() async
    func requestLocationPermission() async
    func startBluetooth() throws
    func stopBluetooth() throws
    func startLocating()
    func startMonitoring()
    func stopMonitoring()
    func unlock(_ handle: AnyObject) async throws -> Int?
    func clearConfiguration() throws
}

/// Compiled in when the Verkada SDK is absent (SPEC-0007-R08). It unlocks nothing and says so.
public final class UnavailablePassSdk: PassSdk {
    public let isLinked = false
    public let isConfigured = false
    public let bluetoothPermission = PassPermission.prompt
    public let locationPermission = PassPermission.prompt
    public var onLockState: ((String, PassLockState) -> Void)?

    public init() {}

    private var unavailable: PassError {
        PassError(.sdkUnavailable, "The Verkada Pass SDK is not linked into this build.")
    }

    public func generateChallenge() throws -> String { throw unavailable }
    public func configure(sdkToken: String, clientId: String, region: PassRegion, verboseLogging: Bool) async throws { throw unavailable }
    public func fetchDoors() async throws -> [PassDoor] { throw unavailable }
    public func requestBluetoothPermission() async {}
    public func requestLocationPermission() async {}
    public func startBluetooth() throws { throw unavailable }
    public func stopBluetooth() throws { throw unavailable }
    public func startLocating() {}
    public func startMonitoring() {}
    public func stopMonitoring() {}
    public func unlock(_ handle: AnyObject) async throws -> Int? { throw unavailable }
    public func clearConfiguration() throws { throw unavailable }
}
