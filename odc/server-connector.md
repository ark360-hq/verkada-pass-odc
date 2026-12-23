# Build sheet: server connector

The server side swaps the Verkada API key for a single-use SDK token for one person. Since the release of 22 Dec 2026 it lives in the ODC library, beside the client actions: three REST methods and two public server actions. The [developer guide](developer-guide.md) builds it, in parts 4 and 5. This page is its contract, and it lists what a fuller server side adds. `connector-reference/index.ts` is that fuller logic in TypeScript.

No session has read the released library. What this page says about it comes from the owner's description and from the notes of the first app that used it.

## What the library holds

| | In the released library |
| --- | --- |
| REST methods | `GetApiToken`, `GetUserByExternalId`, `CreateSdkToken` |
| Server actions | `GetPassConfig`, and `CreatePassSession` with the inputs `CodeChallenge` and `ExternalId` and the outputs `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage` and `HttpStatus`. Every path that fails sets all five |
| User exceptions | `VerkadaUnauthorized`, `VerkadaUserNotFound`, `VerkadaRateLimited`, `VerkadaUnavailable`, `VerkadaRejected`. `VerkadaUnauthorized` becomes `UpstreamUnauthorized` |
| Settings | `VerkadaApiKey` (secret), `VerkadaRegion`, `VerkadaClientId`. Each app that uses the library sets its own values |
| Error codes | `NotAuthorised`, `InvalidChallenge`, `UserNotMapped`, `UpstreamUnauthorized`, `RateLimited`, `UpstreamUnavailable`, `UpstreamRejected`, `NetworkError` |
| The fixed test user | Gone. There is no `VerkadaTestUserId` setting |

**The app supplies the external ID, from the server.** The library cannot know where an app keeps it. So the app has one server action of its own that reads the external ID of the signed-in person and calls `CreatePassSession`. That action takes the code challenge from the phone and nothing else. Never call `CreatePassSession` from a client action, and never pass it a value that the phone sent.

## What the library leaves out

Each of these is in the TypeScript reference and not in the library. An app that needs one adds it in its own server action or its own module. None of it has been tried in ODC.

| Not in the library | What it means | To add it |
| --- | --- | --- |
| A kept API token | Every set-up asks Verkada for a new API token | [API token](#api-token) |
| A second try after HTTP 401 | A 401 or a 403 comes back as `UpstreamUnauthorized` | [API token](#api-token) |
| An audit row and a limit for each person | A library cannot keep data. OutSystems' page *Libraries* says so | An entity in the app, written by the app's own server action. [Data](#data) |
| `SetBleUnlock` | Not built, under that name or as `SetUserBle`. An administrator turns a person's Bluetooth unlock on or off in Verkada Command | [SetBleUnlock](#setbleunlock) |

## Settings

| Setting | Secret | Value |
| --- | --- | --- |
| `VerkadaApiKey` | **Yes** | A dedicated key with an expiry. Endpoints: Access Control (Read/Write). Command has no Pass SDK permission |
| `VerkadaRegion` | No | `US`, `OHIO`, `EU`, `AU` or `GOV` |
| `VerkadaClientId` | No | The app's bundle or package identifier |

Choose the key's endpoints with care, because Verkada does not let you change them later. The door test got an SDK token with a key that has Access Control. Verkada's pages do not say which endpoint covers the user look-up below. In the first app that used the library the look-up answered with a key that has Access Control, by the owner's report of 23 Dec 2026. Core (Read-Only) was the earlier guess, and nobody has tried a key with Core alone. If your ODC app also creates people in Verkada, use a second key for that.

The three settings belong to the library, and each app that uses it sets its own values. `VerkadaGitHubToken` is not one of them. It is an extensibility setting, under **Mobile distribution** > **Extensibility settings**.

Type the values into ODC Portal, on the **Configuration** tab of the app that uses the library, under **Settings**, never into ODC Studio. Logic reads them as `Settings.VerkadaApiKey` and so on. [Part 1 of the guide](developer-guide.md#1-verkada-command) has the clicks to create the key.

## Data

| Entity | Attributes |
| --- | --- |
| `PassUserMapping` | `UserId` (unique), `ExternalId`. Needed only if your app does not already hold the external ID |
| `PassAudit` | `UserId`, `At`, `Action`, `ResultCode` |

Both are entities of the app. The library holds no data. Never add a token, key or code challenge to either.

## External ID

The **external ID** is the only link between a person in ODC and their Verkada user. The library looks the person up by it and never creates them. If Verkada answers the look-up with HTTP 404, the external ID is not set on any person in Verkada, and the app sees `UserNotMapped`. Your ODC app, another system or an administrator can do that. The reference says [how, and what each person needs](reference.md#people-in-verkada).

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

The library consumes the first three as one REST API. The fourth is for `SetBleUnlock`, which the library does not have. To build them:

1. Give each method its header as an input parameter, as [part 4 of the guide](developer-guide.md#4-calls-to-verkada) does: **Send In** is **Header**, and **Name in Request** is the header's name. Paste example JSON for the request and the response. Do not use the **Test** tab with a real key.
2. Optional. The guide types the host into each method instead. Set **On Before Request** to a new action. Assign `Request` to `CustomizedRequest`, then set `CustomizedRequest.BaseURL` to the host for `VerkadaRegion`. One setting then decides the region for the server and the phone.
3. One way to tell the failures apart. Set **On After Response** to a new action. Assign `Response` to `CustomizedResponse`. If `StatusCode` is not 200 to 299, raise a user exception, one for each row in [HTTP failures](#http-failures). The released library does this in one action shared by its three methods.
4. In the example response for the user look-up keep only `user_id`, so names, emails and phone numbers are dropped.

ODC traces record the method, URL, status and time of each call, not the headers or body. The URL of the `ble` call holds the Verkada user id, and the look-up URL holds the external ID. Never pass a token, key or code challenge to `LogMessage`.

## API token

Verkada's token lasts 30 minutes. In the library, `GetApiToken` is the REST method, and `CreatePassSession` calls it on every set-up. Nothing keeps the token.

To keep it, which the library does not do, wrap the call in two private server actions. Keep it in memory only.

| Action | Does |
| --- | --- |
| `RequestApiToken` | Calls the REST method `GetApiToken` and returns the token |
| `GetCachedApiToken` | Calls `RequestApiToken` and nothing else. Set **Cache in Minutes** to 25 |

Do not handle exceptions in either. If `GetCachedApiToken` returned a failure, ODC would keep that for 25 minutes too. With a kept token, ask once more with a new one when Verkada answers HTTP 401.

## CreatePassSession

Inputs `CodeChallenge` and `ExternalId`. Outputs `SdkToken`, `Success`, `ErrorCode`, `ErrorMessage`, `HttpStatus`. In the library.

1. No signed-in user: `NotAuthorised`. The check is `GetUserId() <> NullTextIdentifier()`.
2. `CodeChallenge` does not match `^[A-Za-z0-9_-]{43,128}$`: `InvalidChallenge`. The library checks it with `Length` and `Regex_Replace`.
3. `ExternalId` is empty: `UserNotMapped` with `HttpStatus` 0, and no call to Verkada.
4. Ask Verkada for an API token, with the key from the secret setting.
5. Ask Verkada for the user with that external ID. HTTP 404: `UserNotMapped` with `HttpStatus` 404.
6. Ask for the SDK token with that person's `user_id`. Verkada ties the token to them.
7. Return `SdkToken` and nothing else from Verkada.

**The app's own server action** comes before it. It takes `CodeChallenge` from the phone, finds the signed-in person with `GetUserId()`, reads that person's external ID on the server, and calls `CreatePassSession` with both. It never takes an ID from the client. In the first app it returns `NotAuthorised` when nobody is signed in, and `UserNotMapped` when the person has no external ID or an empty one, before it calls the library. If the app keeps an audit row or a limit for each person, this is the action that does it: count the person's `PassAudit` rows from the last hour, return `RateLimited` over the limit you set, and write a row with the result code, for a failure too.

## SetBleUnlock

Not built, in the library or in the first app. Until it is, an administrator turns a person's Bluetooth unlock on in Verkada Command. As designed: inputs `VerkadaUserId`, `Active`. Outputs `BleUnlock` and the common outputs. Needs an administrator role. Do not expose it publicly. It calls the fourth method in [Calls to Verkada](#calls-to-verkada) with an API token. Get `VerkadaUserId` with the look-up in step 5 above.

## GetPassConfig

In the library. Needs a signed-in user. Returns `Region` and `ClientId`. Never returns the API key.

## HTTP failures

The library's REST API has one **On After Response** action, shared by `GetApiToken`, `GetUserByExternalId` and `CreateSdkToken`. It checks the status in this order, and `CreatePassSession` has one exception handler for each exception and one for **All Exceptions**.

| Verkada answers | The library raises | `ErrorCode` |
| --- | --- | --- |
| 200 to 299 | Nothing. The response passes through | none |
| 401 or 403 | `VerkadaUnauthorized` | `UpstreamUnauthorized` |
| 404 | `VerkadaUserNotFound` | `UserNotMapped` |
| 429 | `VerkadaRateLimited` | `RateLimited` |
| 500 and above | `VerkadaUnavailable` | `UpstreamUnavailable` |
| Anything else, such as 400, 409, 422 or a redirect | `VerkadaRejected` | `UpstreamRejected` |
| Nothing, or any other exception | None. The **All Exceptions** handler takes it | `NetworkError` |

Because the action is shared, a 404 from any of the three calls gives `UserNotMapped`, not only one from the look-up. The TypeScript reference and the guide's own handler answer 401 and 403 with `UpstreamRejected`.

In the released library, `HttpStatus` is a value the library sets. It is not always the status Verkada sent. Only two handlers set a status.

| `ErrorCode` | `HttpStatus` |
| --- | --- |
| `UserNotMapped`, when Verkada answered 404 | 404 |
| `UserNotMapped`, when no external ID was given | 0 |
| `RateLimited` | 429 |
| `UpstreamUnauthorized` | 0. It covers both 401 and 403 |
| `UpstreamUnavailable`, `UpstreamRejected`, `NetworkError` | 0 |
| `NotAuthorised`, `InvalidChallenge` | 0 |

`NotAuthorised`, `InvalidChallenge` and the empty `ExternalId` are Assigns in the main flow, not exceptions. The message for the last is "No external ID was given for the signed-in person."

The owner confirmed the 0 for `NetworkError`, `UpstreamUnavailable` and `UpstreamRejected` on 23 Dec 2026. The checks, the handlers and the 0 for an empty external ID were read from the owner's screenshots of the library that day. The 403 beside 401, and the 0 for `UpstreamUnauthorized`, are the owner's final edits as reported: no session has seen them in ODC Studio, and no test of them is recorded.

ODC does not follow redirects, so a status from 300 to 399 is a failure too. Put Verkada's `error_code` and `message` in `ErrorMessage`. Never put a token or key there.

## Check it

With a real organisation and key. None of these four has been run against the released library. Its first app ran set-up for one mapped person, and nothing else.

1. A signed-in user gets an `SdkToken`. A user whose external ID is empty, or not in Verkada, gets `UserNotMapped`.
2. The client action cannot choose the Verkada user. It comes from the signed-in session.
3. The API key, the API token and the `SdkToken` appear in no log or trace in ODC Portal.
4. A wrong API key gives `UpstreamUnauthorized` in the released library, and `UpstreamRejected` in the TypeScript reference. With the right key back, the next sign-in works.
