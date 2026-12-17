import Foundation

/// Plugin logic above the SDK interface (SPEC-0003). Every method returns the JavaScript result shape.
@MainActor
public final class PassController {
    public typealias Result = [String: Any]

    private static let bluetoothWantedKey = "com.ark360.verkadapass.bluetoothWanted"

    private let sdk: PassSdk
    private let defaults: UserDefaults
    private let retryNanoseconds: UInt64
    private let emit: (String, Result) -> Void
    private let log: (String) -> Void

    /// Nil until a fetch completes in this app run. SDK 0.5.3 does not keep its readers when the app closes (R11).
    private var doors: [String: PassDoor]?
    private var fetch: Task<[PassDoor], Error>?
    private var launch: Task<Void, Never>?
    private var isLocating = false
    private var bleState = "stopped"
    private var lastError: PassError?

    public init(
        sdk: PassSdk, defaults: UserDefaults = .standard, retryNanoseconds: UInt64 = 2_000_000_000,
        emit: @escaping (String, Result) -> Void, log: @escaping (String) -> Void
    ) {
        self.sdk = sdk
        self.defaults = defaults
        self.retryNanoseconds = retryNanoseconds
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

    /// Called from the plugin's load(). Turns Bluetooth back on for a phone that had it on (R23).
    /// Returns the work still to do, so the caller can ask iOS for time to finish it.
    @discardableResult
    public func handleLaunch() -> Task<Void, Never>? {
        guard defaults.bool(forKey: Self.bluetoothWantedKey), sdk.isLinked, sdk.isConfigured, sdk.bluetoothPermission == .granted else { return nil }
        do {
            try startServices()
        } catch {
            launchFailed(error)
            return nil
        }
        let work = Task { await loadDoorsAfterLaunch() }
        launch = work
        return work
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
        do {
            try requireConfigured()
            let fetched = try await loadDoors()
            startLocating()
            return ["Success": true, "Doors": fetched.map(Self.json), "Stale": false]
        } catch {
            return fail("FetchDoors", error, extra: ["Doors": [Result](), "Stale": false])
        }
    }

    public func requestPermissions(bluetooth: Bool, location: Bool) async -> Result {
        if bluetooth, sdk.bluetoothPermission == .prompt { await sdk.requestBluetoothPermission() }
        if location, sdk.locationPermission == .prompt {
            await sdk.requestLocationPermission()
            if bleState == "starting" || bleState == "running" { startMonitoring() }
            startLocating()
        }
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
            guard doors != nil else {
                throw PassError(.notReady, "Call FetchDoors before StartBle.")
            }
            try startServices()
            startLocating()
            setBleState("running")
            defaults.set(true, forKey: Self.bluetoothWantedKey)
            return ["Success": true]
        } catch {
            return fail("StartBle", error)
        }
    }

    public func stopBle() -> Result {
        defaults.removeObject(forKey: Self.bluetoothWantedKey)
        launch?.cancel()
        do {
            try sdk.stopBluetooth()
            sdk.stopMonitoring()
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
            guard let door = doors?[doorId] else {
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
            defaults.removeObject(forKey: Self.bluetoothWantedKey)
            launch?.cancel()
            fetch?.cancel()
            fetch = nil
            // The SDK stops Bluetooth and location monitoring itself (R07).
            try sdk.clearConfiguration()
            doors = nil
            isLocating = false
            setBleState("stopped")
            log("ClearConfiguration Success")
            return ["Success": true]
        } catch {
            return fail("ClearConfiguration", error)
        }
    }

    public func state() -> Result {
        var result: Result = ["Success": true, "BleState": bleState, "IsConfigured": sdk.isConfigured, "SdkLinked": sdk.isLinked]
        if let lastError {
            result["LastErrorCode"] = lastError.code.rawValue
            result["LastErrorMessage"] = lastError.message
        }
        return result
    }

    // MARK: - Doors

    /// One fetch at a time. A second caller gets the same result (R11).
    private func loadDoors() async throws -> [PassDoor] {
        if let fetch { return try await fetch.value }
        let work = Task { () throws -> [PassDoor] in
            // Only ClearConfiguration cancels a fetch, and it has already let go of this one.
            defer { if !Task.isCancelled { fetch = nil } }
            do {
                let fetched = try await sdk.fetchDoors()
                try Task.checkCancellation()
                doors = Dictionary(fetched.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
                if bleState == "starting" { setBleState("running") }
                return fetched
            } catch where Task.isCancelled {
                throw PassError(.notConfigured, "ClearConfiguration ran during the fetch.")
            }
        }
        fetch = work
        return try await work.value
    }

    /// Up to three tries, again only when there was no network (R23).
    private func loadDoorsAfterLaunch() async {
        for attempt in 1...3 where !Task.isCancelled {
            do {
                _ = try await loadDoors()
                return
            } catch {
                if Task.isCancelled { return }
                if attempt == 3 || ErrorMapping.other(error).code != .networkError { return launchFailed(error) }
                try? await Task.sleep(nanoseconds: retryNanoseconds)
            }
        }
    }

    // MARK: - Bluetooth and location

    private func startServices() throws {
        setBleState("starting")
        do {
            try sdk.startBluetooth()
        } catch {
            setBleState("stopped")
            throw error
        }
        startMonitoring()
    }

    private func startMonitoring() {
        if sdk.locationPermission == .granted { sdk.startMonitoring() }
    }

    /// RemoteUnlock needs the current location at a door with a geofence. The SDK has no call that undoes this,
    /// so it runs once, and never at launch (R17, R23).
    private func startLocating() {
        guard !isLocating, doors != nil, sdk.locationPermission == .granted else { return }
        isLocating = true
        sdk.startLocating()
    }

    private func setBleState(_ state: String) {
        guard bleState != state else { return }
        bleState = state
        emit("BleStateChanged", ["State": state])
    }

    // MARK: - Checks and errors

    private func requireLinked() throws {
        if !sdk.isLinked { throw PassError(.sdkUnavailable, "The Verkada Pass SDK is not linked into this build.") }
    }

    private func requireConfigured() throws {
        try requireLinked()
        if !sdk.isConfigured { throw PassError(.notConfigured, "Configure has not been called.") }
    }

    private func record(_ action: String, _ error: Error) -> PassError {
        let failure = ErrorMapping.other(error)
        lastError = failure
        log("\(action) \(failure.code.rawValue)")
        return failure
    }

    /// AuthExpired is for calls only. A FetchDoors that shared this fetch has already raised it (R21).
    private func launchFailed(_ error: Error) {
        let failure = record("Launch", error)
        emit("Error", ["Code": failure.code.rawValue, "Message": failure.message])
    }

    private func fail(_ action: String, _ error: Error, extra: Result = [:]) -> Result {
        let failure = record(action, error)
        if failure.code == .authExpired { emit("AuthExpired", [:]) }
        var result = extra
        result["Success"] = false
        result["ErrorCode"] = failure.code.rawValue
        result["ErrorMessage"] = failure.message
        if let status = failure.httpStatus { result["HttpStatus"] = status }
        return result
    }

    private static func json(_ door: PassDoor) -> Result {
        var result: Result = ["Id": door.id, "Name": door.name, "Type": door.kind.rawValue, "SectionName": door.sectionName]
        if let value = door.buildingId { result["BuildingId"] = value }
        if let value = door.floorId { result["FloorId"] = value }
        if let value = door.imageUrl { result["ImageUrl"] = value }
        return result
    }
}
