import Capacitor
import UIKit
#if SWIFT_PACKAGE
import VerkadaPassCore
#endif

@objc(VerkadaPassPlugin)
public class VerkadaPassPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VerkadaPassPlugin"
    public let jsName = "VerkadaPass"
    public let pluginMethods: [CAPPluginMethod] = [
        "GenerateChallenge", "Configure", "IsConfigured", "FetchDoors", "RequestPermissions", "GetPermissionStatus",
        "StartBle", "StopBle", "RemoteUnlock", "ClearConfiguration", "GetState",
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var controller: PassController?
    private var launchTime = UIBackgroundTaskIdentifier.invalid

    /// Synchronous on purpose: the SDK must exist before iOS hands back Bluetooth state (SPEC-0003-R23).
    /// Capacitor calls this on the main thread.
    override public func load() {
        MainActor.assumeIsolated {
            #if canImport(VerkadaPassSDK)
            let sdk: PassSdk = VerkadaPassSdkAdapter()
            #else
            let sdk: PassSdk = UnavailablePassSdk()
            #endif
            let controller = PassController(
                sdk: sdk,
                emit: { [weak self] name, payload in self?.notifyListeners(name, data: payload) },
                log: { NSLog("VerkadaPass %@", $0) }
            )
            self.controller = controller
            if let work = controller.handleLaunch() { askForTime(toFinish: work) }
        }
    }

    /// iOS may have started the app in the background, where it can suspend it before the doors load.
    @MainActor
    private func askForTime(toFinish work: Task<Void, Never>) {
        launchTime = UIApplication.shared.beginBackgroundTask(withName: "VerkadaPassLaunch") { [weak self] in self?.giveTimeBack() }
        Task {
            await work.value
            giveTimeBack()
        }
    }

    /// iOS ends an app that keeps the time it was given.
    @MainActor
    private func giveTimeBack() {
        guard launchTime != .invalid else { return }
        UIApplication.shared.endBackgroundTask(launchTime)
        launchTime = .invalid
    }

    private func run(_ call: CAPPluginCall, _ body: @escaping @MainActor (PassController) async -> PassController.Result) {
        guard let controller else {
            call.reject("The VerkadaPass plugin has not loaded.")
            return
        }
        Task { @MainActor in call.resolve(await body(controller)) }
    }

    @objc func GenerateChallenge(_ call: CAPPluginCall) { run(call) { $0.generateChallenge() } }

    @objc func Configure(_ call: CAPPluginCall) {
        let (token, clientId, region) = (call.getString("SdkToken"), call.getString("ClientId"), call.getString("Region"))
        let verbose = call.getBool("VerboseLogging") ?? false
        run(call) { await $0.configure(sdkToken: token, clientId: clientId, region: region, verboseLogging: verbose) }
    }

    @objc func IsConfigured(_ call: CAPPluginCall) { run(call) { $0.isConfigured() } }
    @objc func FetchDoors(_ call: CAPPluginCall) { run(call) { await $0.fetchDoors() } }

    @objc func RequestPermissions(_ call: CAPPluginCall) {
        let (bluetooth, location) = (call.getBool("Bluetooth") ?? false, call.getBool("Location") ?? false)
        run(call) { await $0.requestPermissions(bluetooth: bluetooth, location: location) }
    }

    @objc func GetPermissionStatus(_ call: CAPPluginCall) { run(call) { $0.permissionStatus() } }
    @objc func StartBle(_ call: CAPPluginCall) { run(call) { $0.startBle() } }
    @objc func StopBle(_ call: CAPPluginCall) { run(call) { $0.stopBle() } }

    @objc func RemoteUnlock(_ call: CAPPluginCall) {
        let doorId = call.getString("DoorId")
        run(call) { await $0.remoteUnlock(doorId: doorId) }
    }

    @objc func ClearConfiguration(_ call: CAPPluginCall) { run(call) { $0.clearConfiguration() } }
    @objc func GetState(_ call: CAPPluginCall) { run(call) { $0.state() } }
}
