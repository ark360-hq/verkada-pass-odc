# Build sheet: server connector

How to build the server side in ODC Studio. `connector-reference/index.ts` is the same logic in TypeScript. Build it in an ODC app with server actions, not in the mobile library.

## Settings

| Setting | Secret | Value |
| --- | --- | --- |
| `VerkadaApiKey` | **Yes** | A dedicated key with Pass SDK and Access scopes, and an expiry |
| `VerkadaRegion` | No | `US`, `OHIO`, `EU`, `AU` or `GOV` |
| `VerkadaClientId` | No | The app's bundle or package identifier |

## Data

| Entity | Attributes |
| --- | --- |
| `PassUserMapping` | `UserId` (unique), `VerkadaUserId` |
| `PassAudit` | `UserId`, `At`, `Action`, `ResultCode` |

Never add a token, key or code challenge to either.

## Calls to Verkada

Host by region: `US` `https://api.verkada.com`, `OHIO` `https://api.oh.verkada.com`, `EU` `https://api.eu.verkada.com`, `AU` `https://api.au.verkada.com`, `GOV` `https://api.verkadagov.com`.

| Call | Header | Body | Read from response |
| --- | --- | --- | --- |
| `POST {host}/token` | `x-api-key` | none | `token` |
| `POST {host}/v2/access/user/pass/sdk_token` | `x-verkada-auth` | `user_id`, `code_challenge` | `sdk_token` |
| `PUT {host}/v2/access/users/{user_id}/ble` | `x-verkada-auth` | `active` | `ble_unlock` |

Turn off request and response logging on these integrations. The headers and bodies hold secrets.

## CreatePassSession

Input `CodeChallenge`. Outputs `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage`, `HttpStatus`.

1. No signed-in user: `NotAuthorised`.
2. `CodeChallenge` does not match `^[A-Za-z0-9_-]{43,128}$`: `InvalidChallenge`.
3. Over the per-user limit you set: `RateLimited`.
4. API key or region missing: `ConfigurationError`. Unknown region: `InvalidRegion`.
5. Look up `VerkadaUserId` by the signed-in user. None: `UserNotMapped`. Never take a user id from the client.
6. Get the API token. Reuse one for at most 25 minutes, in memory only.
7. Ask for the SDK token. On HTTP 401, drop the API token, get a new one and try once more.
8. Write an audit row with the result code. Return `SdkToken` and nothing else from Verkada.

## SetBleUnlock

Inputs `VerkadaUserId`, `Active`. Outputs `BleUnlock` and the common outputs. Needs an administrator role. Do not expose it publicly.

## GetPassConfig

Needs a signed-in user. Returns `Region` and `ClientId`. Never returns the API key.

## HTTP failures

| Response | `ErrorCode` |
| --- | --- |
| None | `NetworkError` |
| 429 | `RateLimited`, with no retry |
| 500 to 599 | `UpstreamUnavailable` |
| Any other failure, including a second 401 | `UpstreamRejected` |

Put Verkada's `error_code` and `message` in `ErrorMessage`. Never put a token or key there.

## Check it

With a real organisation and key:

1. A signed-in user gets an `SdkToken`. A user with no Verkada user gets `UserNotMapped`.
2. The client action cannot choose the Verkada user. It comes from the signed-in session.
3. The API key, the API token and the `SdkToken` appear in no log.
