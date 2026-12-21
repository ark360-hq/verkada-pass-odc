# Reference: Verkada Pass in ODC

What to look up once the [developer guide](developer-guide.md) has taken you to a door that opens. It is for plugin v0.1.2 and MABS 12.1 (SPEC-0004). Items marked **not proved** have not been tried in an ODC build.

## Client actions

Every action also returns `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text). Check `ErrorCode`, not `ErrorMessage`.

| Action | Inputs | Outputs | Use it |
| --- | --- | --- | --- |
| `CheckPlugin` | | `IsAvailable`, `SdkLinked` | First. `IsAvailable` is false in a browser and in the ODC preview. `SdkLinked` is false when the build left Verkada's SDK out |
| `IsConfigured` | | `IsConfigured` | To see whether the phone holds a credential. It does not say whose |
| `GenerateChallenge` | | `CodeChallenge` | Before `CreatePassSession`. Send the value to the server unchanged |
| `Configure` | `SdkToken`, `ClientId`, `Region` | | With the token from `CreatePassSession`, in the same app session as `GenerateChallenge` |
| `FetchDoors` | | `DoorsJson`, `Stale` | After `Configure`, and each time the app runs or comes back to the front. `StartBle` and `RemoteUnlock` need it |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` | After you have told the person why. It shows the phone's prompts |
| `GetPermissionStatus` | | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` | To read the three statuses without a prompt |
| `StartBle` | `NotificationTitle`, `NotificationText` | | To turn Bluetooth unlock on. Android shows the two texts in its notification. iOS ignores them |
| `StopBle` | | | To turn Bluetooth unlock off. Read [How it behaves](#how-it-behaves) first |
| `RemoteUnlock` | `DoorId` | `DurationSeconds` | To open one door with a tap. `DoorId` comes from the last `FetchDoors` |
| `ClearConfiguration` | | | At sign-out, and before `Configure` when the credential may be another person's |
| `GetState` | | `BleState`, `IsConfigured`, `SdkLinked`, `LastErrorCode`, `LastErrorMessage` | To show the state, on a timer if you do not use the events block |

- `DoorsJson` is a JSON list. Each door has `Id`, `Name`, `Type`, `SectionName`, `BuildingId`, `FloorId` and `ImageUrl`, all text. The app turns it into a list with **JSON Deserialize**, as [part 7 of the guide](developer-guide.md#7-the-test-screen) does.
- A status is `granted`, `denied`, `prompt`, `restricted` or `notApplicable`.
- `BleState` is `stopped`, `starting`, `running` or `unauthorised`.
- `Region` is `US`, `OHIO`, `EU`, `AU` or `GOV`. iOS on MABS 12.1 takes `US`, `EU` and `AU`.
- `DurationSeconds` is how long the door stays unlocked, or 0 when Verkada's SDK gives no time.

## Error codes

The list in [src/errors.ts](../src/errors.ts) is the source. A newer build may add a code, so treat an unknown one as a failure and show its message.

**From the library and the plugin**

| `ErrorCode` | It means | What to do |
| --- | --- | --- |
| `PluginUnavailable` | The plugin is not in this build, or the action ran in a browser or the ODC preview | Use a package built with Capacitor after the app started using the library |
| `SdkUnavailable` | The build left Verkada's SDK out | Remove `VERKADA_PASS_STUB` from the build and create a new package |
| `InvalidArgument` | A required input is missing or empty | Check the inputs of the call |
| `InvalidRegion` | `Region` is not one of the five codes, or this build does not support it | Check `Region`. iOS refuses `OHIO` and `GOV` |
| `NotConfigured` | A call that needs a credential ran before `Configure` | Run the set-up steps |
| `NotReady` | `StartBle` ran on iOS before any `FetchDoors` passed in this run of the app | Call `FetchDoors` first |
| `DoorNotFound` | `DoorId` is not in the list from the last `FetchDoors` | Call `FetchDoors`, then use an `Id` from it |
| `PermissionDenied` | A permission the call needs is not granted | Ask the person to allow Bluetooth in the phone's settings. On Android 9 to 11, allow location |
| `PartialFetch` | Android could not refresh the doors and returned the last known list. `Success` is true and `Stale` is true | Not a failure. Show the doors, and call `FetchDoors` again later |
| `ClearFailed` | Android could not fully remove the stored credential | Call `ClearConfiguration` again. Do not set up another person until it passes |
| `AuthExpired` | Verkada no longer accepts the credential | Call `ClearConfiguration`, then run the set-up steps |
| `RateLimited` | Verkada answered HTTP 429 | Wait, then try once. Do not retry in a loop |
| `NetworkError` | No answer came back | Check the connection and try again |
| `UpstreamUnavailable` | Verkada answered HTTP 500 to 599 | Try again later |
| `UpstreamRejected` | Verkada refused for another reason | Read `ErrorMessage`. The guide lists [the causes seen so far](developer-guide.md#if-something-fails) |
| `Unknown` | Anything else | `ErrorMessage` carries the phone's own description |

**From the server actions**

| `ErrorCode` | It means | What to do |
| --- | --- | --- |
| `NotAuthorised` | Nobody is signed in, or the account lacks the role | Sign in. Check the role in ODC Portal |
| `InvalidChallenge` | The code challenge is not 43 to 128 characters of letters, numbers, `-` and `_` | Send the output of `GenerateChallenge` unchanged |
| `ConfigurationError` | The API key or the region setting has no value | Set them in ODC Portal |
| `UserNotMapped` | The signed-in person has no external ID, or Verkada has no user with it | Make the external ID exactly the same in ODC and in Verkada |

The server actions also return `InvalidRegion`, `RateLimited`, `NetworkError`, `UpstreamUnavailable` and `UpstreamRejected`, with the meanings above.

**From Verkada's SDK, under its own names**

| `ErrorCode` | It means | What to do |
| --- | --- | --- |
| `MissingCodeVerifier` | `Configure` found no code from `GenerateChallenge` | Run `GenerateChallenge` and `Configure` in the same app session |
| `MissingOrganizationId`, `MissingUserId` | On Android, Verkada's SDK reports that `Configure` had no organisation or no user | Run the set-up steps again with a new token |
| `UnlockInProgress` | An unlock is already under way | Wait for it to finish |
| `NoScheduledAccess` | The person has no access to this door at this time | Check their access level and its schedule in Verkada Command |
| `NoLocationPermission` | The door needs the phone's location, and the app is not allowed it | Call `RequestPermissions` with `Location` true |
| `NoBuildingGeofenceRegion` | Verkada's SDK found no geofence region for the door's building | Check the geofence settings in Verkada Command |
| `OutsideGeofenceRegion` | The phone is outside the door's geofence | Unlock from nearer the door |

## Set up the phone in a real app

Run these steps after a person signs in, and each time the app opens with a person signed in. First add a client variable `PassIsMine` (Boolean, default False). Put steps 1 to 7 in one client action, so the token never reaches a screen.

1. `CheckPlugin`. Stop if `IsAvailable` or `SdkLinked` is false.
2. `IsConfigured`. If it and `PassIsMine` are both true, go to step 7. If only `IsConfigured` is true, call `ClearConfiguration`.
3. `GetPassConfig` on the server.
4. `GenerateChallenge`.
5. `CreatePassSession` on the server, with the `CodeChallenge`.
6. `Configure`, with the `SdkToken`, `ClientId` and `Region`. Then set `PassIsMine` to True.
7. `FetchDoors`.
8. The first time, tell the person why, then call `RequestPermissions`.
9. `StartBle`, unless the person has turned Bluetooth unlock off in your app.

Step 2 is for a phone that changes hands. `IsConfigured` says the phone holds a credential, not whose. ODC resets client variables when it signs a person out, and they go when the app is deleted, but iOS can keep the credential. Without this check, the next person could open the last person's doors.

The test screen in the guide skips steps 1 and 2. It calls `ClearConfiguration` every time, which is safe and slower.

| Moment | Call |
| --- | --- |
| The app comes back to the front | `FetchDoors`, in the **On Application Resume** system event. It picks up changes to the person's access |
| Tap to unlock | `RemoteUnlock` with a `DoorId` from `FetchDoors` |
| Sign-out | `ClearConfiguration`, then sign the person out |
| Access revoked | `SetBleUnlock` on the server with `Active` false, then `ClearConfiguration` if the phone is still signed in |
| `AuthExpired` | `ClearConfiguration`, then the steps above |

Rules:

- Do not store, show or log `SdkToken`. It works once, and only for a few minutes.
- `GenerateChallenge` and `Configure` must run in the same app session.
- `StartBle` and `RemoteUnlock` need a `FetchDoors` in the same run of the app. Otherwise `StartBle` returns `NotReady` on iOS, and `RemoteUnlock` returns `DoorNotFound`.
- `PartialFetch` comes with `Success` true.
- `AuthExpired` arrives as an `ErrorCode`, and as an event if you use the block. Act on one of them, so the person is not set up twice.
- On any failure, stop and show the code. Do not retry in a loop.

## People in Verkada

Nothing here creates people in Verkada. The server finds each one by their external ID, and does not depend on what created them: your ODC app, another system, or an administrator.

Whatever creates them must meet Verkada's requirements and fill in the external ID. Verkada's pages show that field in its [API](https://apidocs.verkada.com/reference/postuserviewv2), its directory sync (SCIM) and the [CSV import](https://help.verkada.com/access-control/users-and-credentials/add-a-user-to-the-verkada-access-system/import-access-control-users-csv) in Verkada Command, but not for adding one person by hand. The API treats the external ID and the email as optional. This plugin needs both.

| Each person needs | Why |
| --- | --- |
| An [external ID](server-connector.md#external-id) that ODC also holds | The server finds them by it |
| An email address | Verkada asks for one before Bluetooth unlock can be turned on |
| Access to the doors | `FetchDoors` lists only those. With none, it returns an empty list and no error |
| Remote unlock | `RemoteUnlock` needs **Remote Unlock** on for the person and for the door, both under **Verkada Pass** in Verkada Command. Verkada's API pages show no call for it |
| Bluetooth unlock | A reader opens only when it is on at [four levels](https://help.verkada.com/access-control/configuration/bluetooth-unlock): organisation, site, door and person. `SetBleUnlock` on the server can turn on the person's |

[Part 1 of the guide](developer-guide.md#1-verkada-command) has the clicks for one person and one door.

## Permissions

| | iOS | Android |
| --- | --- | --- |
| `Bluetooth` | Needed for `StartBle` | Needed for `StartBle`. On Android 9 to 11 this asks for location, because the system hides readers without it |
| `Location` | Needed for doors with a geofence. To unlock while the app is closed, the person must set it to **Always** in the phone's settings (**not proved**) | Ask on every version. Needed for doors with a geofence, and the system may hide readers without it |
| `Notifications` | Not used. The status is `notApplicable` | Asked on Android 13 and later, for the notice shown while Bluetooth runs. Before that the status is `notApplicable` |

A person who has refused must change it in the phone's settings. On Android a status reads `prompt` after a first refusal, while the phone will still ask again, and `denied` once it will not. On Android, the phone's own Location setting must be on too.

## Build choices

The plugin picks the newest Verkada SDK that MABS 12.1 can build. There is nothing to set.

| | iOS | Android |
| --- | --- | --- |
| Verkada SDK | 0.5.3 | 1.2.0 |
| Regions | `US`, `EU`, `AU` | All five |
| Settings | CocoaPods, the default. Leave `spmPreview` off | The GitHub token, in the extensibility setting `VerkadaGitHubToken` |

- Build with MABS **12.1** and **Capacitor**. The plugin does not support Cordova. MABS 13 is a beta and is not supported yet.
- The iOS build downloads its SDK from github.com with no login.
- ODC builds for the iOS Simulator with no signing files. To build for an iPhone it needs signing files from a paid Apple Developer Program membership, with a provisioning profile created by hand. It refuses a profile that Xcode made, with `OS-MABS-SIG-40017`, and a free Apple account has no other kind. With a free account, build ODC's source code on a Mac. On 21 Dec 2026 ODC built a Development package with a profile made by hand, and that package opened a door on an iPhone. [The guide](developer-guide.md#8-odc-portal) has the steps and says what each way has proved.
- A build of ODC's source code on a Mac takes the SDK that suits Xcode's Swift version: 0.5.3 when Swift is older than 6.3, as on MABS 12.1, and 1.0.5 from Swift 6.3.
- If the app has the GitHub token setting, the source code download of any build holds the token in clear text. An iOS download had it in `outsystems.config.json`, and the Android build writes it into `variables.gradle` in the generated project. The token is not in the app. An iOS download also holds a built copy of Verkada's SDK. Treat every source code download as secret, and keep it out of every repository.
- A change to the plugin, a permission or a build setting needs a new app package. An over-the-air update does not carry it.
- A build with `VERKADA_PASS_STUB` set leaves Verkada's SDK out. It runs, and `CheckPlugin` reports `SdkLinked` false.

## Events block

Optional, and **not proved**. The block tells a screen about changes as they happen. Without it, call `GetState` on a timer.

1. In the library, create a public block `VerkadaPassEvents` with a local variable `ListenerId` (Text).
2. Add the four events and four client actions listed at the top of `VerkadaPassEvents.OnReady.js`.
3. Paste the two `VerkadaPassEvents` files from [client-actions/](client-actions) into JavaScript elements in the block's **On Ready** and **On Destroy** actions. Keep `ListenerId` as their headers describe.

`OnError` from the block is for showing only. On iOS it means Bluetooth could not start again when the app opened. `GetState` keeps the same code.

## How it behaves

- **`StopBle` is not yet a proved off switch on Android.** In the first door test, with Verkada's Android SDK 1.2.0, a reader still opened after `StopBle` while the app was open. `StopBle` makes that SDK's one stop call. It ends Verkada's service and its notice, and `GetState` then reports `stopped`. Until this note goes, do not tell a person that Bluetooth unlock is off after `StopBle`. To be sure, call `ClearConfiguration`. Verkada documents that it stops Bluetooth, and it removes the credential, so set-up runs again before the next unlock. iOS has not had this test.
- **iOS resumes Bluetooth by itself** when the app opens, if it was on. It stays off after `StopBle`. The plugin first loads the doors, so the phone needs a network connection. Until then `GetState` reports `starting` and readers do not open.
- **iOS SDK 0.5.3 is an old version.** Bluetooth unlock with more than one phone for each person came in 1.0.3. Verkada [may end support for old versions](https://apidocs.verkada.com/reference/introduction-1), so check with them before you go live.
- **Android keeps running** after the app is closed, with its notification showing. `GetState` reports `running` when the app opens again. After the phone restarts, the person must open the app once and the app must call `StartBle`.
- **Android and WorkManager.** The plugin registers Verkada's worker factory when the app starts (ADR-0004). If the app sets its own WorkManager configuration, the plugin logs `WorkManagerAlreadyInitialised` and steps aside. The app must then add `VerkadaPassBle.workerFactory(context)` itself.

## Before a store release

1. **Turn on Android code shrinking.** From February 2027 Google Play requires it for apps with more than 10 MB of compiled code. An almost empty app with this plugin has 18.6 MB, or 2.9 MB shrunk. MABS 12.1 leaves it off. Keep it off until the phone checks in the guide pass. Then add this to the **app's** extensibility configuration, not the library's:

   ```json
   { "buildConfigurations": { "optimizations": { "android": { "minifyEnabled": true } } } }
   ```

   Make a release build and repeat the phone checks. The plugin brings the rules that Verkada's SDK needs. Other plugins may need a newer version. OutSystems lists them in *Optimize Android code with R8*.
2. **Declare the Bluetooth service.** In Google Play Console, open **App content** and declare the `connectedDevice` foreground service, which Verkada's SDK uses. Google asks for a description and a video.
3. **Show the licences** in the app: this plugin's `LICENSE`, and those of the libraries in Verkada's Android SDK, such as JNA and Lazysodium.
4. **Ask Verkada about Apple's privacy manifest.** Their iOS framework has none of its own. The plugin has one for its own code.

Google Play's 16 KB page size rule needs no work here. The native libraries in Verkada's Android SDK 1.2.0 already meet it.
