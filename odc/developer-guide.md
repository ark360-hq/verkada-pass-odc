# Developer guide: Verkada Pass in ODC

How to wrap the plugin as an ODC mobile library, use it in an app, and check the first build (SPEC-0004). It is for MABS 12.1. MABS 13 is a beta and is not supported yet. Steps marked **not proved** have not been tried in an ODC build.

| File here | Use it for |
| --- | --- |
| [server-connector.md](server-connector.md) | The server actions. Build these first |
| [extensibility-configuration.json](extensibility-configuration.json), [buildAction.json](buildAction.json) | The library's build settings |
| [client-actions/](client-actions) | One JavaScript node for each client action, and two for the events block |
| [demo-app-spec.md](demo-app-spec.md) | A one-screen app that tests everything |

## Before you start

- A Verkada organisation with Access, and an API key as [server-connector.md](server-connector.md) describes. The key stays on the server.
- Each person already in Verkada, set up as [below](#people-in-verkada).
- For Android, a GitHub token used for nothing else. On GitHub, create a **personal access token (classic)** with only the `read:packages` scope and an expiry date. iOS needs no login.

### People in Verkada

Nothing here creates people in Verkada. The server finds each one by their external ID, and does not depend on what created them: your ODC app, another system, or an administrator.

Whatever creates them must meet Verkada's requirements and fill in the external ID. Verkada's pages show that field in its [API](https://apidocs.verkada.com/reference/postuserviewv2), its directory sync (SCIM) and the [CSV import](https://help.verkada.com/access-control/users-and-credentials/add-a-user-to-the-verkada-access-system/import-access-control-users-csv) in Verkada Command, but not for adding one person by hand. The API treats the external ID and the email as optional. This plugin needs both.

| Each person needs | Why |
| --- | --- |
| An [external ID](server-connector.md#external-id) that ODC also holds | The server finds them by it |
| An email address | Verkada asks for one before Bluetooth unlock can be turned on |
| Access to the doors | `FetchDoors` lists only those |
| Remote unlock | `RemoteUnlock` needs it. Turn it on in Verkada Command. Verkada's API pages show no call for it |
| Bluetooth unlock | A reader opens only when it is on at [four levels](https://help.verkada.com/access-control/configuration/bluetooth-unlock): organisation, site, door and person. `SetBleUnlock` on the server can turn on the person's |

## 1. Create the library

1. In ODC Studio, create a mobile library named `VerkadaPass`.
2. Import `buildAction.json` as a resource. Set its **Deploy Action** to **Deploy to Target Directory**.
3. Paste `extensibility-configuration.json` into the library's extensibility configuration. ODC replaces the `$` references, so paste it unchanged. Under **Mobile plugin compatibility**, check that **Capacitor** is ticked.
4. Add these extensibility settings, all Text. For `VerkadaGitHubToken`, turn on **Is Secret**. The others are not secret.

   | Setting | Value |
   | --- | --- |
   | `PluginSource` | `https://github.com/ark360-hq/verkada-pass-odc#v0.1.2`. Change the tag to use a newer release. |
   | `VerkadaGitHubToken` | Leave it empty here. A secret has no default. |
   | `BluetoothUsageDescription` | Bluetooth is used to unlock doors you have access to. |
   | `LocationUsageDescription` | Location is used to check you are near a door before it unlocks. |
   | `BackgroundLocationUsageDescription` | Location is used to notice when you arrive at a site, so doors can unlock while your phone is locked. |

5. After publishing the app that uses the library, open it in ODC Portal and go to **Mobile distribution** > **Extensibility settings**. Enter the GitHub token in `VerkadaGitHubToken`. For an iOS-only app, enter `none`.

Enter the token only there. Never type it into the JSON, a default value or a resource. Replace it in ODC Portal before it expires, then build again.

The build writes the token to a Gradle file in the generated Android project, not into the app. **Treat the source code download of an Android build as secret.** Not proved in ODC: in the first build's log, check that the token is not shown. If it is, delete the token on GitHub.

## 2. Add the client actions

For each file in `client-actions/`, except the two that start with `VerkadaPassEvents`:

1. Create a public client action with the file's name.
2. Add the inputs and outputs listed at the top of the file, plus `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text).
3. Add one JavaScript node. Give it parameters with the same names and types, and paste in the whole file.
4. After the node, assign its outputs to the action's outputs.

`FetchDoors` has one more step. Create a public structure `Door` with the Text attributes `Id`, `Name`, `Type`, `SectionName`, `BuildingId`, `FloorId` and `ImageUrl`. After the node, use **JSON Deserialize** to turn `DoorsJson` into a list of `Door`, and return it as `Doors`.

## 3. Add the events block (optional, not proved)

The block tells a screen about changes as they happen. Without it, call `GetState` on a timer.

1. Create a public block `VerkadaPassEvents` with a local variable `ListenerId` (Text).
2. Add the four events and four client actions listed at the top of `VerkadaPassEvents.OnReady.js`.
3. Paste the two files into JavaScript nodes in the block's **On Ready** and **On Destroy** actions. Keep `ListenerId` as their headers describe.

## 4. Use it in the app

**Set up the phone.** Run these steps after a person signs in, and each time the app opens with a person signed in. First add a client variable `PassIsMine` (Boolean, default False). Put steps 1 to 7 in one client action, so the token never reaches a screen:

1. `CheckPlugin`. Stop if `IsAvailable` or `SdkLinked` is false.
2. `IsConfigured`. If it and `PassIsMine` are both true, go to step 7. If only `IsConfigured` is true, call `ClearConfiguration`.
3. `GetPassConfig` on the server.
4. `GenerateChallenge`.
5. `CreatePassSession` on the server, with the `CodeChallenge`.
6. `Configure`, with the `SdkToken`, `ClientId` and `Region`. Use `AU` for Australia. Then set `PassIsMine` to True.
7. `FetchDoors`.
8. The first time, tell the person why, then call `RequestPermissions`.
9. `StartBle`, unless the person has turned Bluetooth unlock off in your app.

Step 2 is for a phone that changes hands. `IsConfigured` says the phone holds a credential, not whose. ODC resets client variables when it signs a person out, and they go when the app is deleted, but iOS can keep the credential. Without this check, the next person could open the last person's doors.

| Moment | Call |
| --- | --- |
| The app comes back to the front | `FetchDoors`, in the **On Application Resume** system event. It picks up changes to the person's access |
| Tap to unlock | `RemoteUnlock` with a `DoorId` from `FetchDoors` |
| Sign-out | `ClearConfiguration`, then sign the person out |
| Access revoked | `SetBleUnlock` on the server with `Active` false, then `ClearConfiguration` if the phone is still signed in |
| `AuthExpired` | `ClearConfiguration`, then the steps above |

Rules:

- Do not store, show or log `SdkToken`. It works once.
- `GenerateChallenge` and `Configure` must run in the same app session.
- `StartBle` and `RemoteUnlock` need a `FetchDoors` in the same app run. Otherwise `StartBle` returns `NotReady` on iOS, and `RemoteUnlock` returns `DoorNotFound`.
- Check `ErrorCode`, not `ErrorMessage`. `PartialFetch` comes with `Success` true.
- `AuthExpired` arrives as an `ErrorCode`, and as an event if you use the block. Act on one of them, so the person is not signed in twice.
- `OnError` from the block is for showing only. On iOS it means Bluetooth could not start again when the app opened. `GetState` keeps the same code.

## 5. Permissions

| | iOS | Android |
| --- | --- | --- |
| `Bluetooth` | Needed for `StartBle` | Needed for `StartBle`. On Android 9 to 11 this asks for location, because the system hides readers without it |
| `Location` | Needed for doors with a geofence. To unlock while the app is closed, the person must set it to **Always** in the phone's settings (not proved) | Ask on every version. Needed for doors with a geofence, and the system may hide readers without it |
| `Notifications` | Not used | Asked on Android 13 and later, for the notice shown while Bluetooth runs |

A person who has refused must change it in the phone's settings. On Android, the phone's own Location setting must be on too.

## 6. Build the app

In ODC Portal, open the app, go to **Mobile distribution** and select **Create package**:

| Option | Choose |
| --- | --- |
| Build type | For the first iOS build, **Simulator**. It needs no certificate, and runs on a Mac with Xcode. For Android, **Debug** |
| MABS version | **12.1**. **Always use the latest stable version** will move to MABS 13 once that is out of beta |
| Mobile framework | **Capacitor**. The plugin does not support Cordova |

The plugin picks the newest Verkada SDK that MABS 12.1 can build:

| | iOS | Android |
| --- | --- | --- |
| Verkada SDK | 0.5.3 | 1.2.0 |
| Regions | `US`, `EU`, `AU` | All five |
| Settings | CocoaPods, the default. Leave `spmPreview` off | The GitHub token from step 1 |

The iOS build downloads its SDK from github.com.

A change to the plugin, a permission or a build setting needs a new app package. An over-the-air update does not carry it.

Check the first build in this order. Step 1 needs only the library and its `CheckPlugin` action, so you can do it before the server side. The iOS Simulator is enough for it: drag the `.app` onto the Simulator to install it. Use a phone for the rest.

1. `CheckPlugin` returns `IsAvailable` and `SdkLinked` true.
2. The steps to set up the phone finish, and `FetchDoors` lists your test door.
3. `RemoteUnlock` opens it.
4. After `StartBle`, the reader opens it when the phone is near.

| If | Look at |
| --- | --- |
| The build cannot find the plugin | `PluginSource` |
| Android stops at "needs a GitHub token" | `VerkadaGitHubToken` has no value in ODC Portal, or the build action did not run |
| Android stops with HTTP 401 from `maven.pkg.github.com` | The token is wrong, expired, or lacks `read:packages` |
| `IsAvailable` is false | You are in a browser or preview, or the package was built with Cordova, or before the library was added |
| `SdkLinked` is false | The build had `VERKADA_PASS_STUB` set |
| `ConfigurationError` or `NotAuthorised` | The server settings, and whether the person is signed in |
| `UserNotMapped` | The person's external ID. It must be exactly the same in ODC and in Verkada |
| `RemoteUnlock` fails | Its `ErrorCode`, and the person's door access and remote unlock in Verkada Command |
| Bluetooth does not open the door | `GetState`, the permissions, the phone's Location setting on Android, and in Verkada Command, Bluetooth unlock at all [four levels](#people-in-verkada) and the door's **Unlock Proximity** |

## 7. Before a store release

1. **Turn on Android code shrinking.** From February 2027 Google Play requires it for apps with more than 10 MB of compiled code. An almost empty app with this plugin has 18.6 MB, or 2.9 MB shrunk. MABS 12.1 leaves it off. Keep it off until the phone checks above pass. Then add this to the **app's** extensibility configuration, not the library's:

   ```json
   { "buildConfigurations": { "optimizations": { "android": { "minifyEnabled": true } } } }
   ```

   Make a release build and repeat the phone checks. The plugin brings the rules that Verkada's SDK needs. Other plugins may need a newer version. OutSystems lists them in *Optimize Android code with R8*.
2. **Declare the Bluetooth service.** In Google Play Console, open **App content** and declare the `connectedDevice` foreground service, which Verkada's SDK uses. Google asks for a description and a video.
3. **Show the licences** in the app: this plugin's `LICENSE`, and those of the libraries in Verkada's Android SDK, such as JNA and Lazysodium.
4. **Ask Verkada about Apple's privacy manifest.** Their iOS framework has none of its own. The plugin has one for its own code.

Google Play's 16 KB page size rule needs no work here. The native libraries in Verkada's Android SDK 1.2.0 already meet it.

## How it behaves

- **iOS resumes Bluetooth by itself** when the app opens, if it was on. It stays off after `StopBle`. The plugin first loads the doors, so the phone needs a network connection. Until then `GetState` reports `starting` and readers do not open.
- **iOS SDK 0.5.3 is an old version.** Bluetooth unlock with more than one phone for each person came in 1.0.3. Verkada [may end support for old versions](https://apidocs.verkada.com/reference/introduction-1), so check with them before you go live.
- **Android keeps running** after the app is closed, with its notification showing. `GetState` reports `running` when the app opens again. After the phone restarts, the person must open the app once and the app must call `StartBle`.
- **Android and WorkManager.** The plugin registers Verkada's worker factory when the app starts (ADR-0004). If the app sets its own WorkManager configuration, the plugin logs `WorkManagerAlreadyInitialised` and steps aside. The app must then add `VerkadaPassBle.workerFactory(context)` itself.
