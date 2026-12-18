# Build sheet: server connector

How to build the finished server side in ODC Studio. `connector-reference/index.ts` is the same logic in TypeScript. Build it in an ODC app with server actions, not in the mobile library.

## Coming from the developer guide

The [developer guide](developer-guide.md) builds a cut-down version first: two of the four calls, and one fixed Verkada user. That version got an SDK token in the door test of 18 Dec 2026. This sheet replaces it. The rest of what is here comes from OutSystems' and Verkada's documentation and has not been tried in ODC.

| In the guide's test version | Here |
| --- | --- |
| `VerkadaTestUserId` names the one Verkada user | The server finds the signed-in person by their [external ID](#external-id). Delete the setting |
| Every set-up asks Verkada for a new API token | `GetCachedApiToken` keeps it for 25 minutes |
| The host is typed into each method | One setting, `VerkadaRegion`, chooses the host |
| Every failure from Verkada is `UpstreamRejected` | Each kind of failure has [its own code](#http-failures) |
| `CreatePassSession` has no `HttpStatus` output. The status is in the message | `HttpStatus` is an output |
| Nothing is recorded | An audit row for each request, and a limit for each person |
| The `PassTester` role guards the action | Any signed-in person with an external ID in Verkada |

## Settings

| Setting | Secret | Value |
| --- | --- | --- |
| `VerkadaApiKey` | **Yes** | A dedicated key with an expiry. Endpoints: Access Control (Read/Write) and Core (Read-Only). Command has no Pass SDK permission |
| `VerkadaRegion` | No | `US`, `OHIO`, `EU`, `AU` or `GOV` |
| `VerkadaClientId` | No | The app's bundle or package identifier |

Choose the key's endpoints with care, because Verkada does not let you change them later. The door test got an SDK token with a key that has Access Control. Verkada's pages do not say which endpoint covers the user look-up below. Core is the likely one, so try that call first. If your ODC app also creates people in Verkada, use a second key for that.

Type the values into ODC Portal, on the app's **Configuration** tab under **Settings**, never into ODC Studio. Logic reads them as `Settings.VerkadaApiKey` and so on. [Part 1 of the guide](developer-guide.md#1-verkada-command) has the clicks to create the key.

## Data

| Entity | Attributes |
| --- | --- |
| `PassUserMapping` | `UserId` (unique), `ExternalId`. Needed only if your app does not already hold the external ID |
| `PassAudit` | `UserId`, `At`, `Action`, `ResultCode` |

Never add a token, key or code challenge to either.

## External ID

The **external ID** is the only link between a person in ODC and their Verkada user. The server looks the person up by it and never creates them. Your ODC app, another system or an administrator can do that. The reference says [how, and what each person needs](reference.md#people-in-verkada).

Any value works, as long as Verkada and ODC hold the same one. For example:

| External ID in Verkada | Where ODC reads it |
| --- | --- |
| An ID from another system | `PassUserMapping`, or wherever your app already keeps it with the person |
| The person's user ID in ODC | `GetUserId()` |
| The person's email | `Email` of the `User` entity |

An ID is the better choice. An email can change, and it can show in ODC traces.

- The two values must be exactly the same. For an email, use lower case in Verkada and `ToLower()` in ODC.
- Verkada allows letters, numbers and `_ @ - . +`, up to 128 characters, and each value only once.
- Only the server may write the value in ODC. Someone who could change their own would get another person's access.
- ODC confirms the email of a built-in account with a code. If you use the email and also allow a company login, use only one your organisation controls.
- If more than one system adds people to Verkada, let only one fill in this field.

## Calls to Verkada

Host by region: `US` `https://api.verkada.com`, `OHIO` `https://api.oh.verkada.com`, `EU` `https://api.eu.verkada.com`, `AU` `https://api.au.verkada.com`, `GOV` `https://api.verkadagov.com`.

| Call | Header | Body | Read from response |
| --- | --- | --- | --- |
| `POST {host}/token` | `x-api-key` | Empty. It must be a POST. Verkada answers a GET with HTTP 403 | `token` |
| `GET {host}/v2/core/users?external_id={externalId}` | `x-verkada-auth` | none | `user_id` |
| `POST {host}/v2/access/user/pass/sdk_token` | `x-verkada-auth` | `user_id`, `code_challenge` | `sdk_token` |
| `PUT {host}/v2/access/users/{user_id}/ble` | `x-verkada-auth` | `active` | `ble_unlock` |

Consume the four as one REST API:

1. Give each method its header as an input parameter, as [part 5 of the guide](developer-guide.md#5-calls-to-verkada) does: **Send In** is **Header**, and **Name in Request** is the header's name. Paste example JSON for the request and the response. Do not use the **Test** tab with a real key.
2. Set **On Before Request** to a new action. Assign `Request` to `CustomizedRequest`, then set `CustomizedRequest.BaseURL` to the host for `VerkadaRegion`. One setting then decides the region for the server and the phone.
3. Set **On After Response** to a new action. Assign `Response` to `CustomizedResponse`. If `StatusCode` is not 200 to 299, raise a user exception, one for each row in [HTTP failures](#http-failures) and one for 401. Start its message with the status, so the handler can set `HttpStatus`.
4. In the example response for the user look-up keep only `user_id`, so names, emails and phone numbers are dropped.

ODC traces record the method, URL, status and time of each call, not the headers or body. The URL of the `ble` call holds the Verkada user id, and the look-up URL holds the external ID. Never pass a token, key or code challenge to `LogMessage`.

## API token

Verkada's token lasts 30 minutes. Keep it in memory only, with two private server actions:

| Action | Does |
| --- | --- |
| `GetApiToken` | Calls `POST {host}/token` and returns the token |
| `GetCachedApiToken` | Calls `GetApiToken` and nothing else. Set **Cache in Minutes** to 25 |

Do not handle exceptions in either. If `GetCachedApiToken` returned a failure, ODC would keep that for 25 minutes too.

In the guide, `GetApiToken` is the REST method. Here it is a server action that calls that method. If ODC does not take the same name twice, rename the method first, for example to `RequestApiToken`.

## CreatePassSession

Input `CodeChallenge`. Outputs `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage`, `HttpStatus`.

1. No signed-in user: `NotAuthorised`.
2. `CodeChallenge` does not match `^[A-Za-z0-9_-]{43,128}$`: `InvalidChallenge`.
3. Count the user's `PassAudit` rows from the last hour. Over the limit you set: `RateLimited`.
4. API key or region missing: `ConfigurationError`. Unknown region: `InvalidRegion`.
5. Read the external ID of the signed-in person, found with `GetUserId()`. None: `UserNotMapped`. Never take an ID from the client.
6. Ask Verkada for the user with that external ID. HTTP 404: `UserNotMapped`.
7. Ask for the SDK token with that person's `user_id`. Verkada ties the token to them.
8. In steps 6 and 7, use the API token from `GetCachedApiToken`. On HTTP 401, get a new one from `GetApiToken` and ask once more.
9. Write an audit row with the result code, for a failure too. Return `SdkToken` and nothing else from Verkada.

## SetBleUnlock

Inputs `VerkadaUserId`, `Active`. Outputs `BleUnlock` and the common outputs. Needs an administrator role. Do not expose it publicly. Calls Verkada the same way as steps 4 and 8 above. Get `VerkadaUserId` with the look-up in step 6.

## GetPassConfig

Needs a signed-in user. Returns `Region` and `ClientId`. Never returns the API key.

## HTTP failures

| Response | `ErrorCode` |
| --- | --- |
| None. ODC raises its own exception | `NetworkError` |
| 404 from the user look-up | `UserNotMapped` |
| 429 | `RateLimited`, with no retry |
| 500 to 599 | `UpstreamUnavailable` |
| Any other failure, including a second 401 | `UpstreamRejected` |

ODC does not follow redirects, so a status from 300 to 399 is a failure too. Put Verkada's `error_code` and `message` in `ErrorMessage`. Never put a token or key there.

## Check it

With a real organisation and key:

1. A signed-in user gets an `SdkToken`. A user whose external ID is empty, or not in Verkada, gets `UserNotMapped`.
2. The client action cannot choose the Verkada user. It comes from the signed-in session.
3. The API key, the API token and the `SdkToken` appear in no log or trace in ODC Portal.
4. A wrong API key gives `UpstreamRejected`. With the right key back, the next sign-in works.
