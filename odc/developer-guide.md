# Developer guide: Verkada Pass in ODC

How to wrap the plugin as an ODC mobile library, use it in an app, and check the first build (SPEC-0004). Steps marked **not proved** have not been tried in an ODC build.

| File here | Use it for |
| --- | --- |
| [server-connector.md](server-connector.md) | The server actions. Build these first |
| [extensibility-configuration.json](extensibility-configuration.json), [buildAction.json](buildAction.json) | The library's build settings |
| [client-actions/](client-actions) | One JavaScript node for each client action, and two for the events block |
| [demo-app-spec.md](demo-app-spec.md) | A one-screen app that tests everything |

## Before you start

- A Verkada organisation with Access, and an API key with Pass SDK and Access scopes. The key stays on the server.
- For Android, a GitHub token used for nothing else. On GitHub, create a **personal access token (classic)** with only the `read:packages` scope and an expiry date. iOS needs no login.

## 1. Create the library

1. In ODC Studio, create a mobile library named `VerkadaPass`.
2. Import `buildAction.json` as a resource. Set its **Deploy Action** to **Deploy to Target Directory**.
3. Paste `extensibility-configuration.json` into the library's extensibility configuration. ODC replaces the `$` references, so paste it unchanged.
4. Add these extensibility settings, all Text. For `VerkadaGitHubToken`, set **Is Secret** to **True**. The others are not secret.

   | Setting | Value |
   | --- | --- |
   | `PluginSource` | `https://github.com/ark360-hq/verkada-pass-odc#v0.1.1`. Change the tag to use a newer release. |
   | `VerkadaGitHubToken` | Leave it empty here. A secret has no default. |
   | `BluetoothUsageDescription` | Bluetooth is used to unlock doors you have access to. |
   | `LocationUsageDescription` | Location is used to check you are near a door before it unlocks. |
   | `BackgroundLocationUsageDescription` | Location is used to notice when you arrive at a site, so doors can unlock while your phone is locked. |

5. After publishing the app that uses the library, open it in ODC Portal and go to **Mobile distribution** > **Extensibility settings**. Enter the GitHub token in `VerkadaGitHubToken`. For an iOS-only app, enter `none`.

Enter the token only there. Never type it into the JSON, a default value or a resource. The build writes it to a Gradle file in the generated project, not into the app. Replace it in ODC Portal before it expires, then build again. **Not proved** in ODC: in the first build's log, check that the token is not shown. If it is, delete the token on GitHub.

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

**First sign-in.** Put steps 1 to 7 in one client action, so the token never reaches a screen:

1. `CheckPlugin`. Stop if `IsAvailable` or `SdkLinked` is false.
2. `IsConfigured`. If true, go to step 7.
3. `GetPassConfig` on the server.
4. `GenerateChallenge`.
5. `CreatePassSession` on the server, with the `CodeChallenge`.
6. `Configure`, with the `SdkToken`, `ClientId` and `Region`. Use `AU` for Australia.
7. `FetchDoors`.
8. Tell the person why, then call `RequestPermissions`.
9. `StartBle`.

| Moment | Call |
| --- | --- |
| Later launches | `FetchDoors`, then `StartBle` |
| Tap to unlock | `RemoteUnlock` with a `DoorId` from `FetchDoors` |
| Sign-out or change of user | `ClearConfiguration`, before any other `Configure` |
| Access revoked | `SetBleUnlock` on the server with `Active` false, then `ClearConfiguration` if the phone is still signed in |
| `AuthExpired` | `ClearConfiguration`, then the first sign-in steps |

Rules:

- Do not store, show or log `SdkToken`. It works once.
- `GenerateChallenge` and `Configure` must run in the same app session.
- `RemoteUnlock` needs a `FetchDoors` in the same app run. Otherwise it returns `DoorNotFound`.
- Check `ErrorCode`, not `ErrorMessage`. `PartialFetch` comes with `Success` true.

## 5. Permissions

| | iOS | Android |
| --- | --- | --- |
| `Bluetooth` | Needed for `StartBle` | Needed for `StartBle` on Android 12 and later. Granted at install before that |
| `Location` | Needed to unlock from the background and for doors with a geofence | Needed for doors with a geofence. Also ask on Android 9 to 11, where the system needs it for Bluetooth scanning |
| `Notifications` | Not used | Asked on Android 13 and later, for the notice shown while Bluetooth runs |

A person who has refused must change it in the phone's settings.

## 6. Build the app

| | MABS 12.1 | MABS 13 (beta) |
| --- | --- | --- |
| iOS SDK | 0.5.3 | 1.0.5 |
| iOS package manager | CocoaPods, the default. Leave `spmPreview` off | Either |
| iOS regions | `US`, `EU`, `AU` | All |
| Android SDK | 1.2.0 | 1.2.0 |

The plugin picks the version. The iOS build downloads the SDK from github.com. On MABS 12.1, `spmPreview` also works on a Mac, but logs a duplicate `KeychainAccess` class that comes from Verkada's package.

Check the first build on a phone, in this order:

1. `CheckPlugin` returns `IsAvailable` and `SdkLinked` true.
2. The first sign-in steps finish, and `FetchDoors` lists your test door.
3. `RemoteUnlock` opens it.
4. After `StartBle`, the reader opens it when the phone is near.

| If | Look at |
| --- | --- |
| The build cannot find the plugin | `PluginSource` |
| Android stops at "needs a GitHub token" | `VerkadaGitHubToken` has no value in ODC Portal, or the build action did not run |
| Android stops with HTTP 401 from `maven.pkg.github.com` | The token is wrong, expired, or lacks `read:packages` |
| `IsAvailable` is false | You are in a browser or preview, or the package was built before the library was added |
| `SdkLinked` is false | The build had `VERKADA_PASS_STUB` set |
| `ConfigurationError`, `UserNotMapped` or `NotAuthorised` | The server settings and user mapping |
| Bluetooth does not open the door | `GetState`, the permissions, and the reader's Bluetooth settings in Verkada Command |

## How it behaves

- **iOS resumes Bluetooth by itself** at launch on a phone that is set up, even after `StopBle`. To keep it off, call `StopBle` again at launch.
- **Android keeps running** after the app is closed, with its notification showing. `GetState` reports `running` when the app opens again.
- **Android and WorkManager.** The plugin registers Verkada's worker factory when the app starts (ADR-0004). If the app sets its own WorkManager configuration, the plugin logs `WorkManagerAlreadyInitialised` and steps aside. The app must then add `VerkadaPassBle.workerFactory(context)` itself.
