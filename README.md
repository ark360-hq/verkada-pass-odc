# Verkada Pass for ODC

Let people unlock Verkada doors with their phone from an OutSystems Developer Cloud (ODC) mobile app.

This repository holds a Capacitor plugin for iOS and Android, the files to wrap it as an ODC mobile library, and a build sheet for the server side. It contains wrapper code only. Each app needs its own Verkada organisation and licence, and each build downloads the Verkada Pass SDK from Verkada.

## Status

**v0.1.2 is a pre-release for MABS 12.1.** It is tested on a Mac with tools that match MABS 12.1. It has not yet been through an ODC build, or used with a phone and a reader. Release notes: [v0.1.2](docs/releases/v0.1.2.md).

| | iOS | Android |
| --- | --- | --- |
| Verkada SDK | 0.5.3 | 1.2.0 |
| Regions | `US`, `EU`, `AU` | `US`, `OHIO`, `EU`, `AU`, `GOV` |

The build picks the SDK version. There is nothing to set. MABS 13 is a beta and is not supported yet.

**Known limits in v0.1.2**

- **Android needs a GitHub token in ODC.** Verkada's Android package needs a GitHub login. The library takes it from a secret setting. This works on a Mac and is not yet tested in ODC.
- **iOS SDK 0.5.3 is old.** It is the newest that MABS 12.1 can build. Bluetooth unlock with more than one phone for each person came in 1.0.3. After iOS closes the app, the phone needs a network connection before readers open again.

## Use it in ODC

You need a Verkada organisation with Access and a compatible reader, a Verkada API key, and a phone on iOS 15 or Android 9 or later.

Each person must already be in Verkada, with an [external ID](odc/server-connector.md#external-id) that ODC also holds. The server side finds them by it, so any system can create them. The guide lists [what each person needs](odc/developer-guide.md#people-in-verkada).

1. **Build the server side** from [odc/server-connector.md](odc/server-connector.md). It finds the signed-in person in Verkada by their external ID, then swaps the API key for a single-use token for them. Keep the key in a **secret** ODC setting, never in the mobile app.
2. **Create the mobile library** from [odc/developer-guide.md](odc/developer-guide.md): one build action, one configuration, five settings, and a client action for each file in `odc/client-actions/`.
3. **Set up the phone once per person.** Call `CheckPlugin`, `GetPassConfig`, `GenerateChallenge`, `CreatePassSession`, `Configure` and `FetchDoors`, then `RequestPermissions` and `StartBle`.
4. **Unlock doors.** With Bluetooth running, the reader unlocks when the phone is in range. To unlock with a tap, call `RemoteUnlock` with a `DoorId` from `FetchDoors`.
5. **Sign out** with `ClearConfiguration`. Also clear the phone when someone else signs in on it. The guide shows how to tell.
6. **Build the app** with MABS 12.1 and Capacitor, leaving `spmPreview` off.

The [developer guide](odc/developer-guide.md) has every step, the permissions each phone needs, and what to check if a build fails. The [demo app](odc/demo-app-spec.md) is one screen that tries everything.

## Client actions

Every action also returns `Success`, `ErrorCode` and `ErrorMessage`.

| Action | Inputs | Outputs |
| --- | --- | --- |
| `CheckPlugin` | | `IsAvailable`, `SdkLinked` |
| `IsConfigured` | | `IsConfigured` |
| `GenerateChallenge` | | `CodeChallenge` |
| `Configure` | `SdkToken`, `ClientId`, `Region` | |
| `FetchDoors` | | `Doors`, `Stale` |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` |
| `GetPermissionStatus` | | The same three statuses |
| `StartBle` | `NotificationTitle`, `NotificationText` (Android) | |
| `StopBle` | | |
| `RemoteUnlock` | `DoorId` | `DurationSeconds` |
| `GetState` | | `BleState`, `IsConfigured`, `SdkLinked`, `LastErrorCode`, `LastErrorMessage` |
| `ClearConfiguration` | | |

## Common errors

| `ErrorCode` | What to do |
| --- | --- |
| `PluginUnavailable` | You are in a browser or preview. Use a phone build. |
| `SdkUnavailable` | The build left the Verkada SDK out. Check the build settings. |
| `InvalidRegion` | Check `Region`. iOS refuses `OHIO` and `GOV`. |
| `NotConfigured` | Run the set-up steps again. |
| `MissingCodeVerifier` | Run `GenerateChallenge` and `Configure` in the same app session. |
| `DoorNotFound`, `NotReady` | Call `FetchDoors` first in this app run. |
| `PermissionDenied` | Ask the person to allow Bluetooth in the phone's settings. On Android 9 to 11, allow location. |
| `PartialFetch` | Not a failure. The doors shown are the last known list. |

The full list is in [src/errors.ts](src/errors.ts).

## Files

```
odc/                  Files and guides for ODC. Start with developer-guide.md
connector-reference/  The server side in TypeScript, as a reference
src/                  TypeScript API
ios/, android/        Native bridges. No SDK binary
docs/                 SDK access and release notes
```

`SPEC-` and `ADR-` numbers in comments refer to ARK360's internal design notes.

## Licence

Apache-2.0. Copyright 2026 ARK360. Verkada's SDK is under its own terms.
