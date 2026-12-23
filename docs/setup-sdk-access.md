# Setting up access to the Verkada Pass SDK

The plugin holds wrapper code only. Each build downloads the SDK from Verkada's own channels (ADR-0001, SPEC-0007). Every app that uses the plugin needs its own Verkada organisation and licence.

| Platform | Pinned version | Set in | Login to download |
| --- | --- | --- | --- |
| iOS on MABS 12.1 | 0.5.3 | `Package.swift` and the podspec | None |
| iOS with Swift 6.3 or later, not in MABS 12.1 | 1.0.5 | The same two files | None |
| Android | 1.2.0 | `android/build.gradle` | A GitHub token that can read Verkada's package |

## Two different tokens

| | SDK token | GitHub token |
| --- | --- | --- |
| Used | On the phone, at run time | On the build machine, at build time |
| Purpose | Gives one worker's phone its credential | Downloads the Android SDK |
| Comes from | The server action `CreatePassSession`, which calls Verkada's API | The GitHub account of the developer who builds the app |
| Platforms | iOS and Android | Android only. The iOS build downloads its SDK with no login |
| Life | Single use, a few minutes | As set on GitHub |

It is the developer's own GitHub token: the developer who builds the app signs in to GitHub with it, so the build can read Verkada's Android package, which is public but asks for a login. It is not the plugin author's token. It ends up in every source code download of the app, so replace it when it expires.

Neither goes in this repository. The Verkada API key is a third secret. It stays in an ODC secret setting on the server.

## Android on a developer Mac

Verkada's GitHub repository is public, but its Maven package answers HTTP 401 without a login (checked 16 Dec 2026). GitHub Packages asks for a token even for a public package.

1. Give the GitHub command line login the package scope. This opens a browser to approve it.

   ```bash
   gh auth refresh -h github.com -s read:packages
   ```

2. Build your Capacitor app from its `android` folder with that login. The token goes into this one command's environment and is not written to disk.

   ```bash
   VERKADA_PASS_GPR_TOKEN="$(gh auth token)" ./gradlew assembleDebug
   ```

On 16 Dec 2026 a login with `read:packages` was enough. Verkada did not have to grant anything first.

The build reads Gradle property `verkadaPassGprToken` first, then environment variable `VERKADA_PASS_GPR_TOKEN`. Do not put the token in a `gradle.properties` file inside any repository.

## Building without the SDK

Set Gradle property `verkadaPassStub=true`, or environment variable `VERKADA_PASS_STUB=1` on either platform. The app builds and runs, every SDK call returns `SdkUnavailable`, and `GetState` reports `SdkLinked` false. It cannot unlock a door.

## In an ODC build

| Question | State on 18 Dec 2026 |
| --- | --- |
| Can MABS pass a GitHub token to Gradle as a secret? | Yes, by a secret extensibility setting and a build action. An ODC build on MABS 12.1 downloaded the SDK this way on 18 Dec 2026. The [developer guide](../odc/developer-guide.md) has the steps. Do not paste a token into the extensibility configuration. The token ends up in the source code download of any build: in the generated Android project, and in `outsystems.config.json` in an iOS download. Keep those downloads secret. The log of that build did not show the token. |
| Can MABS 12.1 build Android with the SDK? | Yes, with SDK 1.2.0. A Debug build from ODC opened a door at a reader on 18 Dec 2026, by tap and by Bluetooth. The module brings Kotlin 2.2.10, and an app set to Kotlin 1.9.24 builds on a Mac. No Release build from ODC is recorded yet. |
| Can MABS 12.1 build iOS with the SDK? | Yes, with SDK 0.5.3 and the default CocoaPods. ODC built Simulator packages with the plugin and the SDK inside on 17 and 18 Dec 2026, both with Xcode 26.3, the Xcode of MABS 12.1. The 18 Dec one used Capacitor 8.3.7 and CocoaPods 1.16.2, and `CheckPlugin` returned `IsAvailable` and `SdkLinked` true in the iOS Simulator. On 21 Dec 2026 ODC also built a Development package for a phone. The owner reports that the IPA installed, the app opened, and the iPhone opened a door by tap and by Bluetooth. The SDK version inside that IPA was not read. That package needs signing files from a paid Apple Developer Program membership, and the [developer guide](../odc/developer-guide.md#8-odc-portal) has a free way onto an iPhone. MABS needs to reach github.com during `pod install`. Regions `OHIO` and `GOV` are refused. |
| Does an ODC Swift Package Manager build fetch the SDK? | Works on a Mac, but logs a duplicate `KeychainAccess` class that comes from Verkada's package. Not tested in ODC (SPEC-0001-R07), and not needed on MABS 12.1. |
| Can ODC fetch this plugin? | Yes, from a public GitHub address, as OutSystems' own plugins do. The ODC build of 18 Dec 2026 fetched v0.1.2 that way. No way to use a private repository was found. |
