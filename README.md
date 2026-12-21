# Verkada Pass for ODC

Let people unlock Verkada doors with their phone from an OutSystems Developer Cloud (ODC) mobile app.

This repository holds a Capacitor plugin for iOS and Android, the files to wrap it as an ODC mobile library, and a build sheet for the server side. It contains wrapper code only. Each app needs its own Verkada organisation and licence, and each build downloads the Verkada Pass SDK from Verkada.

## Status

**v0.1.2 is a pre-release for MABS 12.1.** It is tested on a Mac with tools that match MABS 12.1. An Android Debug build from ODC opened a door at a reader on 18 Dec 2026, by tap and by Bluetooth. An iOS Development package from ODC opened a door on an iPhone on 21 Dec 2026, by tap and by Bluetooth. That is the MVP success test: configure, list doors, tap unlock, and Bluetooth proximity, on both phones. Later steps of the phone script were not run, and this release closes at that state. Release notes: [v0.1.2](docs/releases/v0.1.2.md).

| | iOS | Android |
| --- | --- | --- |
| Verkada SDK | 0.5.3 | 1.2.0 |
| Regions | `US`, `EU`, `AU` | `US`, `OHIO`, `EU`, `AU`, `GOV` |

The build picks the SDK version. There is nothing to set. MABS 13 is a beta and is not supported yet.

**Known limits in v0.1.2**

- **`StopBle` is not yet a proved off switch on Android.** In the first door test the reader still opened after it. When Bluetooth unlock must be off, use `ClearConfiguration`. The [reference](odc/reference.md#how-it-behaves) says more.
- **Android needs a GitHub token in ODC.** Verkada's Android package needs a GitHub login. The library takes it from a secret setting, and the first ODC build used it that way. The source code download of any build holds the token, iOS included, so keep those downloads secret.
- **ODC needs a paid Apple membership to build for an iPhone.** It refuses the provisioning profile of a free Apple account. The Simulator build type needs no signing files, and the [developer guide](odc/developer-guide.md#8-odc-portal) has a free way onto an iPhone. On 21 Dec 2026 ODC built a Development package with a profile made by hand, and that package ran on an iPhone.
- **iOS SDK 0.5.3 is old.** It is the newest that MABS 12.1 can build. Bluetooth unlock with more than one phone for each person came in 1.0.3. After iOS closes the app, the phone needs a network connection before readers open again.

## Use it in ODC

You need an ODC organisation, a Verkada organisation with Access and a Verkada reader, a Verkada API key, and a phone on iOS 15 or Android 9 or later.

**Start with the [developer guide](odc/developer-guide.md).** It is one numbered path from an empty ODC environment to a door that opens: the set-up in Verkada Command, the mobile library, a small test app with its server actions, the package, and the test at the door. Each test step says what the screen should show, and a table lists what to check when it does not.

| Page | Use it for |
| --- | --- |
| [odc/developer-guide.md](odc/developer-guide.md) | Your first door. Follow it in order |
| [odc/reference.md](odc/reference.md) | Every client action and error code, the set-up order for a real app, permissions, and what a store release needs |
| [odc/server-connector.md](odc/server-connector.md) | The finished server side. It finds each signed-in person in Verkada by their external ID |
| [docs/setup-sdk-access.md](docs/setup-sdk-access.md) | How a build gets Verkada's SDK |

How it fits together:

1. **A mobile library** wraps the plugin: one build action, one configuration, five settings, and a client action for each file in `odc/client-actions/`.
2. **The server side** swaps the Verkada API key for a single-use token for one person. The key stays in a **secret** ODC setting, never in the mobile app.
3. **The phone is set up once per person.** The app calls `CheckPlugin`, `GetPassConfig`, `GenerateChallenge`, `CreatePassSession`, `Configure` and `FetchDoors`, then `RequestPermissions` and `StartBle`.
4. **Doors unlock.** With Bluetooth running, the reader unlocks when the phone is in range. To unlock with a tap, the app calls `RemoteUnlock` with a door's `Id` from `FetchDoors`.
5. **Sign-out** calls `ClearConfiguration`. The app also clears the phone when someone else signs in on it.

Each person must already be in Verkada. The guide's first test uses one test person. After that, the server side finds each person by an [external ID](odc/server-connector.md#external-id) that ODC also holds, so any system can create them. The reference lists [what each person needs](odc/reference.md#people-in-verkada).

## Client actions

Every action also returns `Success`, `ErrorCode` and `ErrorMessage`.

| Action | Inputs | Outputs |
| --- | --- | --- |
| `CheckPlugin` | | `IsAvailable`, `SdkLinked` |
| `IsConfigured` | | `IsConfigured` |
| `GenerateChallenge` | | `CodeChallenge` |
| `Configure` | `SdkToken`, `ClientId`, `Region` | |
| `FetchDoors` | | `DoorsJson`, `Stale` |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` |
| `GetPermissionStatus` | | The same three statuses |
| `StartBle` | `NotificationTitle`, `NotificationText` (Android) | |
| `StopBle` | | |
| `RemoteUnlock` | `DoorId` | `DurationSeconds` |
| `GetState` | | `BleState`, `IsConfigured`, `SdkLinked`, `LastErrorCode`, `LastErrorMessage` |
| `ClearConfiguration` | | |

`DoorsJson` is a JSON list of doors. The app turns it into a list of its own `Door` structure.

## Errors

Every action reports a failure in `ErrorCode`. The reference explains [every code](odc/reference.md#error-codes), and the guide lists [the failures seen in the first door test](odc/developer-guide.md#if-something-fails) with their causes. The source of the list is [src/errors.ts](src/errors.ts).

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
