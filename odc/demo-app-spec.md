# Demo app

One developer screen that runs the MVP on a phone (SPEC-0004). It is not the worker product. Example data only: user `user-example-001`, door `Site Gate A`.

## Screen

| Part | Shows or does |
| --- | --- |
| Build | `IsAvailable` and `SdkLinked` from `CheckPlugin` |
| Credential | `IsConfigured`. Button **Set up this phone** |
| Permissions | The three statuses. Button **Allow access**, after a line saying why |
| Doors | List from `FetchDoors`, with a note when `Stale` is true. Button **Unlock** on each |
| Bluetooth | `BleState`. Buttons **Start** and **Stop** |
| Last result | `ErrorCode` and `ErrorMessage` |
| Sign out | Calls `ClearConfiguration`, then signs out |

Every control has a text label, and every status is written in words as well as any colour.

## Set up this phone

1. `ClearConfiguration`, if `IsConfigured` is true. The credential may be the last person's.
2. `GetPassConfig` (server) gives `Region` and `ClientId`.
3. `GenerateChallenge` gives `CodeChallenge`.
4. `CreatePassSession` (server) takes `CodeChallenge` and gives `SdkToken`.
5. `Configure` takes `SdkToken`, `ClientId` and `Region`. These steps sit in one client action, so `SdkToken` never reaches a screen variable.
6. `FetchDoors`.

On any failure, stop and show the code. Do not retry in a loop.
