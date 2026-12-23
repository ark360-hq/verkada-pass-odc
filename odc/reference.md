# Reference: Verkada Pass in ODC

What to look up once the [developer guide](developer-guide.md) has taken you to a door that opens. It is for plugin v0.1.2 and MABS 12.1 (SPEC-0004), and for the ODC library as it was released on 22 Dec 2026. Items marked **not proved** have not been tried in an ODC build. [Not tested yet](#not-tested-yet) lists what nobody has run.

## Client actions

The released library has ten client actions. Every action also returns `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text). Check `ErrorCode`, not `ErrorMessage`.

| Action | Inputs | Outputs | Use it |
| --- | --- | --- | --- |
| `CheckPlugin` | | `IsAvailable`, `SdkLinked` | First. `IsAvailable` is false in a browser and in the ODC preview. `SdkLinked` is false when the build left Verkada's SDK out |
| `GenerateChallenge` | | `CodeChallenge` | Before the app's server action that calls `CreatePassSession`. Send the value to the server unchanged |
| `Configure` | `SdkToken`, `ClientId`, `Region` | | With the token from the server, in the same app session as `GenerateChallenge` |
| `FetchDoors` | | `DoorsJson`, `Stale` | After `Configure`, and each time the app runs or comes back to the front. `StartBle` and `RemoteUnlock` need it |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` | After you have told the person why. It shows the phone's prompts |
| `StartBle` | `NotificationTitle`, `NotificationText` | | To turn Bluetooth unlock on. Android shows the two texts in its notification. iOS ignores them |
| `StopBle` | | | To turn Bluetooth unlock off. Read [How it behaves](#how-it-behaves) first |
| `RemoteUnlock` | `DoorId` | `DurationSeconds` | To open one door with a tap. `DoorId` comes from the last `FetchDoors` |
| `ClearConfiguration` | | | At sign-out, and before `Configure` when the credential may be another person's |
| `GetState` | | `BleState`, `IsConfigured`, `SdkLinked`, `LastErrorCode`, `LastErrorMessage` | To see whether the phone holds a credential, and to show the state. `IsConfigured` does not say whose credential it is. Read `BleState` after `StartBle`, not before |

The plugin's `odc/client-actions` folder has two more files. The released library does not use them.

| File | In the library |
| --- | --- |
| `IsConfigured` | No. Use `IsConfigured` from `GetState` |
| `GetPermissionStatus` | No. `RequestPermissions` returns the same three statuses, and shows the phone's prompt for a permission that is still open |

**A client action catches nothing for the app.** It reports a failure of the plugin in `ErrorCode`, with `Success` false, and raises no exception. It has no exception handler of its own. So each app flow needs both: a check of `Success` after every call, and an **All Exceptions** handler for the rest, such as a server action that cannot be reached. OutSystems' page *Exception Handling Mechanism* says that the app's global handler does not cover **On Application Ready**, so a flow that starts there must have its own.

- `DoorsJson` is a JSON list. Each door has `Id`, `Name`, `Type`, `SectionName`, `BuildingId`, `FloorId` and `ImageUrl`, all text. The app turns it into a list with **JSON Deserialize**, as [part 7 of the guide](developer-guide.md#7-the-test-screen) does.
- A status is `granted`, `denied`, `prompt`, `restricted` or `notApplicable`.
- `BleState` is `stopped`, `starting`, `running` or `unauthorised`.
- `Region` is `US`, `OHIO`, `EU`, `AU` or `GOV`. iOS on MABS 12.1 takes `US`, `EU` and `AU`.
- `DurationSeconds` is how long the door stays unlocked, or 0 when Verkada's SDK gives no time.

## Server actions

The library holds the server side too. Both actions are public, and both need a signed-in person.

| Action | Inputs | Outputs | Use it |
| --- | --- | --- | --- |
| `GetPassConfig` | | `Region`, `ClientId` | Before `Configure`. It never returns the API key |
| `CreatePassSession` | `CodeChallenge`, `ExternalId` | `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage`, `HttpStatus`. Every path that fails sets all five | From the app's own server action only. That action reads the external ID of the signed-in person on the server. Never pass one that came from the phone |

The library has three settings, `VerkadaApiKey` (secret), `VerkadaRegion` and `VerkadaClientId`. Each app that uses it sets its own values in ODC Portal, on the app's **Configuration** tab under **Settings**.

Inside, the library calls three REST methods: `GetApiToken`, `GetUserByExternalId` and `CreateSdkToken`. It raises five user exceptions of its own, `VerkadaUnauthorized`, `VerkadaUserNotFound`, `VerkadaRateLimited`, `VerkadaUnavailable` and `VerkadaRejected`, and `CreatePassSession` turns them into the codes below. `VerkadaUnauthorized` becomes `UpstreamUnauthorized`, and `VerkadaRejected` becomes `UpstreamRejected`. It keeps no API token between calls, and does not ask again after an HTTP 401. [The build sheet](server-connector.md) has the detail, and what the library leaves out.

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
| `NotAuthorised` | Nobody is signed in | Sign in, then run set-up again |
| `InvalidChallenge` | The code challenge is not 43 to 128 characters of letters, numbers, `-` and `_` | Send the output of `GenerateChallenge` unchanged |
| `ConfigurationError` | The API key or the region setting has no value. Only the [TypeScript reference](../connector-reference/index.ts) returns this. The released library does not | Set them in ODC Portal |
| `UpstreamUnauthorized` | Verkada answered 401 or 403: the API key is missing, wrong or expired, or lacks a permission the call needs. The library's `VerkadaUnauthorized` exception gives this code. Only the released library returns it. The plugin and the TypeScript reference do not have it | Check `VerkadaApiKey`, its expiry, its permissions and its region in ODC Portal. The person on the phone cannot fix it |
| `UserNotMapped` | The signed-in person has no external ID in ODC, or Verkada answered HTTP 404. A 404 from the look-up means the external ID is not set on any person in Verkada. The library gives this code for a 404 from any of its three calls, so a misspelt address in a REST method shows the same way | Set the external ID on the person in Verkada, exactly as ODC holds it. `HttpStatus` tells the two cases apart: 0 when no external ID was given, 404 when Verkada answered |

The released library's `CreatePassSession` returns eight codes: `NotAuthorised`, `InvalidChallenge`, `UpstreamUnauthorized` and `UserNotMapped` from this table, and `RateLimited`, `NetworkError`, `UpstreamUnavailable` and `UpstreamRejected` with the meanings above. The TypeScript reference also returns `InvalidRegion`.

**`HttpStatus` is a value the library sets, not always the status Verkada sent.** Only two handlers set a status, 404 and 429. Every other path returns 0, so use `ErrorCode` to decide what to do.

| `ErrorCode` | `HttpStatus` |
| --- | --- |
| `UserNotMapped`, when Verkada answered 404 | 404 |
| `UserNotMapped`, when no external ID was given | 0 |
| `RateLimited` | 429 |
| `UpstreamUnauthorized` | 0. It covers both 401 and 403 |
| `UpstreamUnavailable`, `UpstreamRejected`, `NetworkError` | 0 |
| `NotAuthorised`, `InvalidChallenge` | 0 |

`NetworkError` comes from the **All Exceptions** handler, so it also covers any failure that is not one of the library's five exceptions, not only a lost connection. `NotAuthorised`, `InvalidChallenge` and the empty external ID are set in the main flow, with no exception.

The owner confirmed the 0 for `NetworkError`, `UpstreamUnavailable` and `UpstreamRejected` on 23 Dec 2026. The checks, the handlers and the 0 for an empty external ID were read from the owner's screenshots of the library that day. The 403 beside 401, and the 0 for `UpstreamUnauthorized`, are the owner's final edits as reported: no session has seen them in ODC Studio, and no test of them is recorded. [The build sheet](server-connector.md#http-failures) has the checks in order.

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

Put the whole set-up in one client action, `SetUpPass`, so the token never reaches a screen. Run it from **On Application Ready**, and again right after a person signs in. First add a client variable `PassIsMine` (Boolean, default False). This is the pattern of the first app that used the library.

1. If nobody is signed in, end. Then read the release switch from the server, and end when it is off.
2. `CheckPlugin`. It passes only when `Success`, `IsAvailable` and `SdkLinked` are all true. If any is false, this copy of the app cannot unlock doors. Show a message that asks the person to update the app, and end.
3. `GetState`. If `IsConfigured` and `PassIsMine` are both true, go to step 9. If `IsConfigured` is true and `PassIsMine` is false, call `ClearConfiguration`.
4. `GetPassConfig` on the server.
5. `GenerateChallenge`.
6. The app's own server action, with the `CodeChallenge`. It reads the external ID of the signed-in person and calls the library's `CreatePassSession`. It returns `NotAuthorised` when nobody is signed in, and `UserNotMapped` when the person has no external ID or an empty one.
7. `Configure`, with the `SdkToken`, `ClientId` and `Region`.
8. Set `PassIsMine` to True.
9. `FetchDoors`.
10. The first time, tell the person why, then call `RequestPermissions`.
11. `StartBle`, unless the person has turned Bluetooth unlock off in your app.
12. `GetState` again, and show its `BleState`. The `GetState` of step 3 ran before `StartBle`, so it reads `stopped`.

After each call, check `Success` and end on a failure. Give the action an **All Exceptions** handler as well, because the library's actions have none.

Step 3 is for a phone that changes hands. `IsConfigured` says the phone holds a credential, not whose. ODC resets client variables when it signs a person out, and they go when the app is deleted, but iOS can keep the credential. Without this check, the next person could open the last person's doors.

**The release switch is required.** It is a value on the server that the app's owner alone changes, and it starts as off. It holds Pass back from people until the package that has the plugin is approved in the app stores. The flows can reach phones before that, over the air, and with the switch off they do nothing. The owner turns it on by hand once the new package is out. The switch is the app's own. The library has none.

**The plugin must be in the package that people install.** A flow can reach a phone over the air, and the plugin cannot. So an old package, from before the plugin, shows the message of step 2 only once it has received the new flows and the switch is on.

The test screen in the guide skips steps 1 to 3. It calls `ClearConfiguration` every time, which is safe and slower.

| Moment | Call |
| --- | --- |
| The app comes back to the front | `FetchDoors`, in the **On Application Resume** system event. It picks up changes to the person's access |
| Tap to unlock | `RemoteUnlock` with a `DoorId` from `FetchDoors` |
| Sign-out | `ClearConfiguration`, then set `PassIsMine` to False, then sign the person out |
| `AuthExpired` | `ClearConfiguration`, then end. Do not run set-up again from the same flow. The next start of the app, or the next sign-in, sets the phone up again |
| Access revoked | An administrator turns off the person's Bluetooth unlock in Verkada Command. Then `ClearConfiguration` if the phone is still signed in. No server action for the first part is built. [The build sheet](server-connector.md#setbleunlock) describes one |

Rules:

- Do not store, show or log `SdkToken`. It works once, and only for a few minutes.
- `GenerateChallenge` and `Configure` must run in the same app session.
- **An app that only uses Bluetooth still needs `FetchDoors`.** Call it in every run of the app, before `StartBle`, even when the app shows no list of doors and has no button to unlock. On iOS, `StartBle` returns `NotReady` until a `FetchDoors` has passed in that run. Call it on resume as well. iOS can end an app in the background, and the next time the person opens it is a new run.
- `RemoteUnlock` needs a `FetchDoors` in the same run too. Otherwise it returns `DoorNotFound`.
- `PartialFetch` comes with `Success` true.
- `AuthExpired` arrives as an `ErrorCode`, and as an event if you use the block. Act on one of them, so the phone is not cleared twice.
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
| Bluetooth unlock | A reader opens only when it is on at [four levels](https://help.verkada.com/access-control/configuration/bluetooth-unlock): organisation, site, door and person. An administrator turns on the person's in Verkada Command. No server action for it is built. [The build sheet](server-connector.md#setbleunlock) describes one |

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
| Settings | CocoaPods, the default. Leave `spmPreview` off. No GitHub token | The GitHub token, in the extensibility setting `VerkadaGitHubToken` |

- Build with MABS **12.1** and **Capacitor**, and nothing else. The plugin does not support Cordova. MABS 13 is a beta and is not supported yet.
- **An app that moves from Cordova to Capacitor** can stop with `OS-MCO-40006`. OutSystems' page for that code says a Capacitor app needs the universal extensibility schema in the app and in every library it uses. Move each Cordova-based configuration to the universal schema, or remove the library that has not moved. This library's configuration already uses the universal schema.
- **The GitHub token is for Android only, and is the developer's own.** It is the developer's own GitHub token: the developer who builds the app signs in to GitHub with it, so the build can read Verkada's Android package, which is public but asks for a login. It is not the plugin author's token. For an app that is only built for iOS, enter `none`.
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

## Not tested yet

Treat each of these as unknown until someone runs it.

| What | State |
| --- | --- |
| The released library at a reader | Not tested. The first app to use it ran set-up and read `BleState` `running`. Nobody has yet held that phone to a reader |
| The same app, closed and opened again | Not tested |
| A person with no external ID in Verkada | Not tested. The app should see `UserNotMapped` |
| A locked iPhone at the reader | Not tested |
| Android with the app closed, while only its notification shows | Not tested |
| An Android build with code shrinking (R8) on | Not tested |
| A second person on the same phone: `ClearConfiguration`, then set-up | Not tested |
| Starting the app with no network | Open. From reading the first app's flow only: the read of the release switch at the start fails with no signal, and set-up ends before `StartBle`. Not run, and not fixed |
| `StopBle` on Android | Open. The reader still opened after it in the first door test |

The door tests of 18 and 21 Dec 2026 did open a door on Android and on an iPhone, by tap and by Bluetooth. They ran on the guide's earlier test app, with the server side in the app and one fixed Verkada user.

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
