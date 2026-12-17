# Build sheet: server connector

How to build the server side in ODC Studio. `connector-reference/index.ts` is the same logic in TypeScript. Build it in an ODC app with server actions, not in the mobile library. The ODC steps come from OutSystems' documentation and have not been tried yet.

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

Consume the three as one REST API:

1. In the **Headers** tab of each method, add its header. It becomes an input of the method.
2. Set **On Before Request** to a new action. Assign `Request` to `CustomizedRequest`, then set `CustomizedRequest.BaseURL` to the host for `VerkadaRegion`. One setting then decides the region for the server and the phone.
3. Set **On After Response** to a new action. Assign `Response` to `CustomizedResponse`. If `StatusCode` is not 200 to 299, raise a user exception, one for each row in [HTTP failures](#http-failures) and one for 401. Start its message with the status, so the handler can set `HttpStatus`.

ODC traces record the method, URL, status and time of each call, not the headers or body. The URL of the `ble` call holds the Verkada user id. Never pass a token, key or code challenge to `LogMessage`.

## API token

Verkada's token lasts 30 minutes. Keep it in memory only, with two private server actions:

| Action | Does |
| --- | --- |
| `GetApiToken` | Calls `POST {host}/token` and returns the token |
| `GetCachedApiToken` | Calls `GetApiToken` and nothing else. Set **Cache in Minutes** to 25 |

Do not handle exceptions in either. If `GetCachedApiToken` returned a failure, ODC would keep that for 25 minutes too.

## CreatePassSession

Input `CodeChallenge`. Outputs `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage`, `HttpStatus`.

1. No signed-in user: `NotAuthorised`.
2. `CodeChallenge` does not match `^[A-Za-z0-9_-]{43,128}$`: `InvalidChallenge`.
3. Count the user's `PassAudit` rows from the last hour. Over the limit you set: `RateLimited`.
4. API key or region missing: `ConfigurationError`. Unknown region: `InvalidRegion`.
5. Look up `VerkadaUserId` by the signed-in user. None: `UserNotMapped`. Never take a user id from the client.
6. Ask for the SDK token, with the API token from `GetCachedApiToken`.
7. On HTTP 401, get a new API token from `GetApiToken` and ask once more.
8. Write an audit row with the result code, for a failure too. Return `SdkToken` and nothing else from Verkada.

## SetBleUnlock

Inputs `VerkadaUserId`, `Active`. Outputs `BleUnlock` and the common outputs. Needs an administrator role. Do not expose it publicly. Calls Verkada the same way as steps 4, 6 and 7 above.

## GetPassConfig

Needs a signed-in user. Returns `Region` and `ClientId`. Never returns the API key.

## HTTP failures

| Response | `ErrorCode` |
| --- | --- |
| None. ODC raises its own exception | `NetworkError` |
| 429 | `RateLimited`, with no retry |
| 500 to 599 | `UpstreamUnavailable` |
| Any other failure, including a second 401 | `UpstreamRejected` |

ODC does not follow redirects, so a status from 300 to 399 is a failure too. Put Verkada's `error_code` and `message` in `ErrorMessage`. Never put a token or key there.

## Check it

With a real organisation and key:

1. A signed-in user gets an `SdkToken`. A user with no Verkada user gets `UserNotMapped`.
2. The client action cannot choose the Verkada user. It comes from the signed-in session.
3. The API key, the API token and the `SdkToken` appear in no log or trace in ODC Portal.
4. A wrong API key gives `UpstreamRejected`. With the right key back, the next sign-in works.
