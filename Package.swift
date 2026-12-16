// swift-tools-version: 5.9
import Foundation
import PackageDescription

// SPEC-0007. Switches read when the package is resolved:
//   VERKADA_PASS_STUB=1       leave the Verkada SDK out; every SDK call answers SdkUnavailable.
//   VERKADA_PASS_CORE_ONLY=1  logic target and its tests only, so `swift test` runs on a Mac.
let environment = ProcessInfo.processInfo.environment
let stub = environment["VERKADA_PASS_STUB"] == "1"
let coreOnly = environment["VERKADA_PASS_CORE_ONLY"] == "1"

// The iOS pins (SPEC-0007-R11). The podspec repeats them, and a test compares the two.
// Swift older than 6.3 cannot read the interface file in SDK 0.6.0 or later, so MABS 12.x,
// which has Swift 6.2, gets 0.5.3 (ADR-0007).
#if compiler(>=6.3)
let verkadaPassSdkVersion: Version = "1.0.5"
let sdkSettings: [SwiftSetting] = [.define("VERKADA_PASS_SDK_1")]
#else
let verkadaPassSdkVersion: Version = "0.5.3"
let sdkSettings: [SwiftSetting] = []
#endif

var products: [Product] = []
var dependencies: [Package.Dependency] = []
var targets: [Target] = [
    .target(name: "VerkadaPassCore", path: "ios/Sources/VerkadaPassCore"),
]

if coreOnly {
    // The npm package leaves the tests out, so an app build must not name them.
    targets.append(.testTarget(name: "VerkadaPassCoreTests", dependencies: ["VerkadaPassCore"], path: "ios/Tests/VerkadaPassCoreTests"))
} else {
    var pluginDependencies: [Target.Dependency] = [
        "VerkadaPassCore",
        .product(name: "Capacitor", package: "capacitor-swift-pm"),
        .product(name: "Cordova", package: "capacitor-swift-pm"),
    ]
    dependencies.append(.package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", "7.0.0"..<"9.0.0"))
    if !stub {
        dependencies.append(.package(url: "https://github.com/verkada/Verkada-Pass-iOS-SDK.git", exact: verkadaPassSdkVersion))
        pluginDependencies.append(.product(name: "VerkadaPassSDK", package: "Verkada-Pass-iOS-SDK"))
    }
    targets.append(.target(
        name: "VerkadaPassPlugin", dependencies: pluginDependencies, path: "ios/Sources/VerkadaPassPlugin",
        resources: [.process("PrivacyInfo.xcprivacy")], swiftSettings: sdkSettings
    ))
    products.append(.library(name: "Ark360CapacitorVerkadaPass", targets: ["VerkadaPassPlugin"]))
}

let package = Package(
    name: "Ark360CapacitorVerkadaPass",
    platforms: [.iOS(.v15), .macOS(.v12)],
    products: products,
    dependencies: dependencies,
    targets: targets
)
