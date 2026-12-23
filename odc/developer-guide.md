# Developer guide: Verkada Pass in ODC

One path, in order, from an empty ODC environment to a phone that opens a Verkada door. Follow it from top to bottom. It is for plugin v0.1.2 and MABS 12.1 (SPEC-0004). MABS 13 is a beta and is not supported yet.

You build a mobile library that wraps the plugin and holds the server side, and a small test app with one screen. On 18 Dec 2026 an Android phone opened a door at a reader with an earlier arrangement of these steps, by tap and by Bluetooth. On 21 Dec 2026 an iPhone did the same, on a Development package that ODC built. In those tests the server side was in the app and used one fixed Verkada user.

The guide now follows the library as it was released on 22 Dec 2026: the server side is in the library, and each person is found in Verkada by an external ID. The first app to use that library has run set-up as far as Bluetooth `running`. It has not yet opened a door at a reader. Steps marked **not proved** were not part of any of these runs. No session has read the released library itself. Its shape here comes from the owner's description and from the notes of the first app that used it. **Stop Bluetooth unlock** and **Clear this phone** on the iPhone, and a locked iPhone at the reader, are not proved either. [Part 9](#9-test-at-the-door) lists what has not been tested.

| Part | You end with |
| --- | --- |
| [1. Verkada Command](#1-verkada-command) | An API key, a test door and a test person |
| [2. GitHub token](#2-github-token-android-only) | A token for the Android build |
| [3. The library](#3-the-library) | `VerkadaPass`, with ten client actions and three settings |
| [4. Calls to Verkada](#4-calls-to-verkada) | Three REST methods, in the library |
| [5. Server actions](#5-server-actions) | `GetPassConfig` and `CreatePassSession`, in the library, released |
| [6. The app](#6-the-app) | `Pass Demo`, with the library's actions and one server action of its own |
| [7. The test screen](#7-the-test-screen) | One screen with six buttons |
| [8. ODC Portal](#8-odc-portal) | Setting values, your access, and the app on a phone |
| [9. Test at the door](#9-test-at-the-door) | A door that opens |
| [If something fails](#if-something-fails) | The cause of each failure seen so far |
| [Before other people sign in](#before-other-people-sign-in) | What to change for a real app |

Two more pages: [reference.md](reference.md) lists every action, error code and permission, and [server-connector.md](server-connector.md) describes the server side that the library holds, and what it leaves out.

## What you need

- **ODC.** An organisation where you can create a library and an app, release a library, create mobile packages, and in ODC Portal change an app's settings and give an account a role. ODC Studio installed.
- **Verkada.** An organisation with Access, a Verkada reader on a test door, and an Org Admin. Only an Org Admin can create an API key. In the door test, Verkada did not have to turn anything on for the organisation first. The test also needs a person with an email address and an external ID, and an access group and an access level to give them the door. Part 1 uses ones you already have. Verkada's help pages say how to create them.
- **A phone.** Android 9 or later for the first test. An iPhone needs iOS 15 or later. For ODC to build for an iPhone you also need a paid Apple Developer Program membership. With a free Apple account you can build ODC's source code on a Mac instead ([part 8](#8-odc-portal)).
- **For Android, the developer's own GitHub account.** The build downloads Verkada's Android SDK from GitHub, which asks for a login. An iOS build needs none.

Three secrets pass through your hands. Each has one home.

| Secret | Its only home |
| --- | --- |
| Verkada API key | The secret setting `VerkadaApiKey`, typed in ODC Portal in [part 8](#8-odc-portal). Never ODC Studio, the mobile app, a screenshot or an error report |
| GitHub token | The extensibility setting `VerkadaGitHubToken`, typed in ODC Portal in part 8 |
| SDK token | Nowhere. It goes from the server action straight into `Configure`, and works once |

The external ID is not a secret, but only the server may read it for a person. The phone never sends one.

Labels in ODC Studio and ODC Portal are the ones in OutSystems' documentation or the ones used in the door test. If a click does not match what you see, note the part and step number.

## 1. Verkada Command

The labels here are from Verkada's help pages.

**The API key.** An Org Admin does this.

1. In Verkada Command, open the **Verkada API** tab on the Organization Settings page, and click **+ New API Key**.
2. Give the key a name. Under **Endpoints**, choose **Access Control** and **Read/Write**.
3. Set an **Expiration**, and generate the key.
4. Copy the key into a password manager now. Command shows it once.

There is no Pass SDK permission to choose. The door tests ran on a key with Access Control. In the first app that used the library, the look-up of a person by external ID also answered with a key that has Access Control, by the owner's report of 23 Dec 2026. Verkada's pages do not say which permission covers that look-up. A key's permissions cannot be changed later, and [the settings](server-connector.md#settings) say more.

The key works only on the API host of the region your organisation was created in. Note your region's code and host.

| Region | Code | Host |
| --- | --- | --- |
| United States | `US` | `https://api.verkada.com` |
| United States, second region | `OHIO` | `https://api.oh.verkada.com` |
| Europe | `EU` | `https://api.eu.verkada.com` |
| Australia | `AU` | `https://api.au.verkada.com` |
| GovCloud | `GOV` | `https://api.verkadagov.com` |

An iOS build on MABS 12.1 works in `US`, `EU` and `AU` only.

**Bluetooth unlock for the organisation and the site.**

5. Go to **All Products** > **Access**. In the left navigation, click **Settings** > **Site access settings**, and turn on **Enable Bluetooth Door Unlock**.
6. Select the site in the **All Sites** dropdown, open **Settings** > **Site access settings** again, and turn on **Enable Bluetooth Door Unlock** there too.

**The test door.**

7. In **Doors & schedules** > **Doors**, select the door and click **Settings** at the bottom right. Under **Verkada Pass**, turn on **Remote Unlock** and **Bluetooth Unlock**.

**The test person.** Use a person with an email address. Verkada asks for one before Bluetooth unlock can be turned on. In the door test, a Verkada admin set up the test person by hand.

8. Give the person the door. They must be in an access group that has an access level that includes the door. In **Doors & schedules** > **Doors**, select the door, click **Access**, then **Add Access Levels**. In **User access** > **Groups**, select the group, click **Access** > **Add Access Levels**, and under **Members** click **Add Members**.
9. In **User access** > **Users**, select the person and click **Profile**. Under **Verkada Pass**, turn on **Remote Unlock** and **Bluetooth Unlock**.
10. Give the person an external ID: the email address of the account you will sign in with on the phone, in lower case. Verkada's pages show that field in its API, its directory sync and the CSV import in Verkada Command, but not on the page for changing one person by hand. [The reference](reference.md#people-in-verkada) links them. (**Not proved.** The door tests of 18 and 21 Dec 2026 used a fixed Verkada user ID and no external ID.)

| If this is missing | You will see |
| --- | --- |
| An external ID that matches the account's email | Set-up stops with `StartPassSession: UserNotMapped` |
| An access level that includes the door | Set-up passes with `0 doors`. It is not an error |
| **Remote Unlock** on the door or on the person | The **Unlock** button fails |
| Bluetooth unlock at any of the four levels: organisation, site, door, person | Bluetooth runs, but the reader does not open |

## 2. GitHub token (Android only)

1. On GitHub, create a **personal access token (classic)** with only the `read:packages` scope, and an expiry date. Use it for nothing else.
2. Keep it in a password manager until [part 8](#8-odc-portal).

Create the token in your own GitHub account, as the developer who builds the app. Do not use the plugin author's. The developer who builds the app signs in to GitHub with it, so the build can read Verkada's Android package, which is public but asks for a login. The token ends up in every source code download of the app, so replace it when it expires or when you hand the app on.

Skip this part for an app that is only ever built for iOS. Only the Android build uses the token. The iOS build downloads its SDK with no login.

## 3. The library

The library holds both sides. Ten client actions wrap the plugin for the phone. Three REST methods and two server actions are the server side, which swaps the Verkada API key for a single-use token for one person. OutSystems' page *Libraries* names a wrapper around an external system, such as a REST service, as a use for a library. Parts 3 to 5 build the library, and part 5 releases it.

Take every file in this part from the release you will build with, which is the tag at the end of `PluginSource` below: <https://github.com/ark360-hq/verkada-pass-odc/tree/v0.1.2/odc>. To copy a file, open it there, click **Raw**, and copy all of it. Take only the files this part names. The pages in that folder are from that release, and this guide replaces them.

**Create the library.**

1. In ODC Portal, click **Create** and choose **Library**. If ODC asks which kind, choose a mobile library. Name it `VerkadaPass`. ODC Studio opens.

**Add the build settings.**

2. Save `buildAction.json` from that folder to your computer, under the same name. In ODC Studio, import it as a resource of the library, in the **Resources** folder. OutSystems' pages do not say which tab holds that folder. Look on the **Data** tab first. Select the resource and set **Deploy Action** to **Deploy to Target Directory**.
3. Click the library's name in ODC Studio. A window with its properties opens. Select **Extensibility settings**.
4. Copy all of `extensibility-configuration.json` and paste it into the JSON editor, in place of what is there. Do not change it. ODC fills in the `$` references.
5. Under **Mobile plugin compatibility**, check that **Capacitor** is ticked.
6. In the pane beside the editor, right-click **Extensibility Settings** and select **Add Extensibility Setting**. Add these five, all Text, each with the default value shown. Type each value as it is shown. If ODC Studio wants an expression there, put it in quotes. For `VerkadaGitHubToken`, turn on **Is Secret**.

   | Setting | Default value |
   | --- | --- |
   | `PluginSource` | `https://github.com/ark360-hq/verkada-pass-odc#v0.1.2`. Change the tag to use a newer release |
   | `VerkadaGitHubToken` | None. A secret has no default. You enter it in ODC Portal in [part 8](#8-odc-portal) |
   | `BluetoothUsageDescription` | Bluetooth is used to unlock doors you have access to. |
   | `LocationUsageDescription` | Location is used to check you are near a door before it unlocks. |
   | `BackgroundLocationUsageDescription` | Location is used to notice when you arrive at a site, so doors can unlock while your phone is locked. |

Never type the GitHub token into the JSON, a default value or a resource.

**Add the ten client actions.** Each one is a client action with one JavaScript element. Do steps 7 to 14 for each row of the table.

| Action and file | Inputs | Outputs, besides the three in step 10 |
| --- | --- | --- |
| `CheckPlugin` | none | `IsAvailable` (Boolean), `SdkLinked` (Boolean) |
| `GenerateChallenge` | none | `CodeChallenge` (Text) |
| `Configure` | `SdkToken`, `ClientId`, `Region` (Text) | none |
| `FetchDoors` | none | `DoorsJson` (Text), `Stale` (Boolean) |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` (Boolean, not mandatory, default `True`) | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` (Text) |
| `StartBle` | `NotificationTitle`, `NotificationText` (Text, not mandatory) | none |
| `StopBle` | none | none |
| `RemoteUnlock` | `DoorId` (Text) | `DurationSeconds` (Integer) |
| `ClearConfiguration` | none | none |
| `GetState` | none | `BleState` (Text), `IsConfigured` (Boolean), `SdkLinked` (Boolean), `LastErrorCode` (Text), `LastErrorMessage` (Text) |

7. On the **Logic** tab, right-click **Client Actions** and choose **Add Client Action**. Give it the name in the table.
8. In its properties, set **Public** to **Yes**.
9. For each input: right-click the action, choose **Add Input Parameter**, and set its name and **Data Type**. Where the table says not mandatory, set **Is Mandatory** to **No**. Where it gives a default, set **Default Value**.
10. Right-click the action and choose **Add Output Parameter**. Add `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text), then the outputs in the table.
11. Double-click the action to open its flow. Drag a **JavaScript** element onto the line between **Start** and **End**.
12. Double-click the JavaScript element. In its editor, click **Add Input Parameter** for each input and **Add Output Parameter** for each output, with the same names and types as the action. Then paste the whole of the action's file from `client-actions/` in place of any code there, and click **Close**.
13. If the action has inputs, select the JavaScript element in the flow and set each of its inputs to the action's input of the same name.
14. Drag an **Assign** onto the line after the JavaScript element. Add one row for each output: `Success` = `JavaScript1.Success`, `ErrorCode` = `JavaScript1.ErrorCode`, `ErrorMessage` = `JavaScript1.ErrorMessage`, and so on. If your element has another name, use it.

`FetchDoors` returns the doors as text, in `DoorsJson`. The app turns that into a list in [part 7](#7-the-test-screen). The comments at the top of `FetchDoors.js` and `IsConfigured.js` in v0.1.2 point to an older arrangement and an older guide. Follow this guide.

The folder holds two more files. The released library does not use them.

| File | Why the library leaves it out |
| --- | --- |
| `IsConfigured` | `GetState` returns `IsConfigured` as well, so the library has no separate action for it |
| `GetPermissionStatus` | `RequestPermissions` returns the same three statuses. It also shows the phone's prompts for a permission that is still open |

The door test of 18 Dec 2026 built these ten. A client action reports a failure of the plugin in `ErrorCode`, and raises no exception for it. It has no exception handler of its own, so anything else that goes wrong in a flow reaches the app. [Part 7](#7-the-test-screen) adds a handler for that.

**Add the three settings.**

15. On the **Data** tab, right-click **Settings** and choose **Add Setting**. Add these three, all Text.

   | Setting | Set in ODC Studio |
   | --- | --- |
   | `VerkadaApiKey` | **Is secret** to **Yes**. No default |
   | `VerkadaRegion` | No default. In part 8 you give it your region code |
   | `VerkadaClientId` | No default. In part 8 you give it the app's identifier |

The values go in through ODC Portal in [part 8](#8-odc-portal), on the app that uses the library, so no key is saved with the library. OutSystems' page *Configure app settings* says that the portal lists an app's own settings and the settings inherited from libraries. The notes of the first app say the same: the library holds these three, and each app that uses it gets its own values. `VerkadaGitHubToken` is not among them. It is an extensibility setting, under **Mobile distribution**.

Do not release the library yet. Parts 4 and 5 add the server side to it.

## 4. Calls to Verkada

Do not type the API key into ODC Studio. The example JSON below is all the window needs, so leave its **Test** tab alone. Parts 4 and 5 are built in the library `VerkadaPass`, not in the app.

In the addresses below, use the host for your region from [part 1](#1-verkada-command). The examples are for Australia.

**`GetApiToken`**

1. On the **Logic** tab, open the **Integrations** folder, right-click **REST** and choose **Consume REST API**.
2. Choose **Add single method** and click **Continue**.
3. Set the method to **POST** and the **Method URL** to your host and `/token`, for example `https://api.au.verkada.com/token`. It must be POST. Verkada answers a GET with HTTP 403.
4. On the **Body** tab, leave **Request** empty. In **Response**, paste `{"token":"abc"}`.
5. Click **OK**. ODC may label this button **Finish**.
6. Rename the new REST API to `VerkadaApi` and its method to `GetApiToken` (right-click, **Rename**).
7. Right-click `GetApiToken`, choose **Add Input Parameter** and name it `XApiKey` (Text). In its properties, set **Send In** to **Header** and **Name in Request** to `x-api-key`.

**`GetUserByExternalId`**

8. Right-click `VerkadaApi` and choose **Add REST API Method**. Choose **Add single method** if ODC asks.
9. Leave the method as **GET** and set the **Method URL** to your host and `/v2/core/users?external_id={ExternalId}`, for example `https://api.au.verkada.com/v2/core/users?external_id={ExternalId}`. The name in braces becomes the input parameter `ExternalId`.
10. On the **Body** tab, leave **Request** empty. In **Response**, paste `{"user_id":"abc"}` and nothing more. The method then drops the person's name, email and phone number from Verkada's answer.
11. Click **OK** or **Finish**, and rename the method to `GetUserByExternalId`.
12. Right-click `GetUserByExternalId`, choose **Add Input Parameter** and name it `XVerkadaAuth` (Text). Set **Send In** to **Header** and **Name in Request** to `x-verkada-auth`.

(**Not proved** in the door tests, which had no look-up. The released library has this method. These steps follow OutSystems' pages, and no session has checked them against the library.)

**`CreateSdkToken`**

13. Right-click `VerkadaApi` and choose **Add REST API Method**. Choose **Add single method** if ODC asks.
14. Set the method to **POST** and the **Method URL** to your host and `/v2/access/user/pass/sdk_token`, for example `https://api.au.verkada.com/v2/access/user/pass/sdk_token`.
15. On the **Body** tab, paste `{"user_id":"abc","code_challenge":"abc"}` in **Request** and `{"sdk_token":"abc"}` in **Response**.
16. Click **OK** or **Finish**, and rename the method to `CreateSdkToken`.
17. Right-click `CreateSdkToken`, choose **Add Input Parameter** and name it `XVerkadaAuth` (Text). Set **Send In** to **Header** and **Name in Request** to `x-verkada-auth`.

## 5. Server actions

**`GetPassConfig`**

1. On the **Logic** tab, right-click **Server Actions** and choose **Add Server Action**. Name it `GetPassConfig`, and in its properties set **Public** to **Yes**.
2. Add the output parameters `Region` and `ClientId`, both Text.
3. Open it and drag an **Assign** between **Start** and **End**. Rows: `Region` = `Settings.VerkadaRegion`, and `ClientId` = `Settings.VerkadaClientId`. If ODC writes a setting differently, pick it in the expression editor.

**`CreatePassSession`**

4. Add a server action `CreatePassSession` and set **Public** to **Yes**. Give it the inputs `CodeChallenge` (Text) and `ExternalId` (Text), and the outputs `SdkToken` (Text), `Success` (Boolean), `ErrorCode` (Text), `ErrorMessage` (Text) and `HttpStatus` (Integer). Every path that fails sets all five.
5. Open it. Drag an **If** onto the line after **Start**, and set **Condition** to `GetUserId() <> NullTextIdentifier()`. With `NullIdentifier()` ODC Studio warns about the type. Drag an **Assign** beside the If and connect the **False** side to it. Rows: `ErrorCode` = `"NotAuthorised"`, and `ErrorMessage` = `"Nobody is signed in."`. Drag an **End** below it and connect it.
6. On the **True** side, check `CodeChallenge` the same way: it must be 43 to 128 characters, each a letter, a number, `-` or `_`. If it is not, set `ErrorCode` to `"InvalidChallenge"` and end. The released library makes this check with `Length` and `Regex_Replace`, because `Regex_Search` cannot go inside an **If**.
7. Check `ExternalId` the same way. If it is empty, set `ErrorCode` to `"UserNotMapped"` and end, before any call to Verkada.
8. Drag `GetApiToken` from the **Logic** tab. Set `XApiKey` to `Settings.VerkadaApiKey`.
9. Drag `GetUserByExternalId` after it. Set `XVerkadaAuth` to `GetApiToken.Response.Token` and `ExternalId` to `ExternalId`.
10. Drag `CreateSdkToken` after it. Set `XVerkadaAuth` to `GetApiToken.Response.Token`. Expand its **Request** and set `User_id` to `GetUserByExternalId.Response.User_id` and `Code_challenge` to `CodeChallenge`. If ODC spelled a name differently, pick it in the expression editor.
11. Drag an **Assign** after it, before **End**. Rows: `SdkToken` = `CreateSdkToken.Response.Sdk_token`, and `Success` = `True`.
12. Drag an **Exception Handler** onto an empty part of the canvas, and set its **Exception** to **All Exceptions**. Connect an **Assign** below it, with the rows `Success` = `False`, `ErrorCode` = `"UpstreamRejected"` and `ErrorMessage` = `AllExceptions.ExceptionMessage`. Connect an **End** below that.

**`ExternalId` is not for the phone to fill in.** The app's own server action reads it for the signed-in person and passes it on, as [part 6](#6-the-app) does. A value that came from the phone would let one person ask for another person's doors. Never call `CreatePassSession` from a client action or a screen.

ODC raises an exception when Verkada answers with a failure, so the handler is where a wrong key or an unknown person shows up. The message carries the HTTP status. The released library returns these codes.

| What happened | `ErrorCode` |
| --- | --- |
| Nobody is signed in | `NotAuthorised` |
| The code challenge has the wrong form | `InvalidChallenge` |
| `ExternalId` is empty, or Verkada answers the look-up with HTTP 404. A 404 means no person in Verkada has that external ID | `UserNotMapped` |
| Verkada answers HTTP 429 | `RateLimited` |
| Verkada answers HTTP 500 to 599 | `UpstreamUnavailable` |
| No answer comes back | `NetworkError` |
| Any other failure from Verkada | `UpstreamRejected` |

Step 12 gives every failure from Verkada the one code `UpstreamRejected`, as the door tests did. The released library tells them apart with five user exceptions: `VerkadaUnauthorized`, `VerkadaUserNotFound`, `VerkadaRateLimited`, `VerkadaUnavailable` and `VerkadaRejected`. `VerkadaUnauthorized` becomes the code `UpstreamUnauthorized`, which only the library returns, and `VerkadaRejected` becomes `UpstreamRejected`. It raises `VerkadaUnauthorized` on 401 and on 403, in one **On After Response** action that its three methods share, so a 404 from any of them gives `UserNotMapped`. `HttpStatus` is 404 or 429 from two of its handlers and 0 from every other path, and [the reference](reference.md#error-codes) lists them. The guide has no clicks for raising them. [The build sheet](server-connector.md#http-failures) gives one way. (**Not proved** by a session: steps 5 to 7 and 9, and the exceptions. They come from the notes of the first app, and no session has read the library.)

The library keeps no API token between calls, and it does not ask again after an HTTP 401. Each set-up asks Verkada for a new API token. Return nothing else from Verkada. The API key and the API token stay on the server.

**Publish and release.**

13. Check that the **TrueChange** tab shows no errors, and click **1-Click Publish**.
14. Click **Release Library** in ODC Studio. The release continues in ODC Portal. You can also start it there: go to **Apps**, choose **Library** in the dropdown, open the dropdown beside the library's name and select **Release Library**.
15. In ODC Portal, click **Release library**. Select the newest revision and click **Continue**. Enter a version number, for example `0.1.2`, and release notes. Both are required. Click **Continue**, then **Release library**.

An app cannot use a library that has never been released. After each later change to the library, publish it, release it again, and take the update that ODC Studio offers when you next open the app.

## 6. The app

1. In ODC Portal, click **Create** and choose **Mobile app**. Name it `Pass Demo`. ODC Studio opens.
2. Click the **Add public elements** icon on the top toolbar (Ctrl+Q, or Cmd+D on a Mac). Select the ten client actions and the two server actions of `VerkadaPass` and click **Add**. ODC has also called this window **Add shared elements**.

**`StartPassSession`.** This is the app's own server action. It finds the external ID of the signed-in person on the server and hands it to the library.

3. On the **Logic** tab, right-click **Server Actions** and choose **Add Server Action**. Name it `StartPassSession`. Give it the input `CodeChallenge` (Text) and the outputs `SdkToken` (Text), `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text). It has no input for a person.
4. Open it. Drag an **Aggregate** onto the line after **Start**, with the `User` entity as its source and the filter `User.Id = GetUserId()`. If ODC names it differently, use that name in the next step.
5. Drag the library's `CreatePassSession` after it. Set `CodeChallenge` to `CodeChallenge` and `ExternalId` to `ToLower(GetUserById.List.Current.User.Email)`.
6. Drag an **Assign** after it, before **End**. Rows: `SdkToken` = `CreatePassSession.SdkToken`, `Success` = `CreatePassSession.Success`, `ErrorCode` = `CreatePassSession.ErrorCode` and `ErrorMessage` = `CreatePassSession.ErrorMessage`.

The library's `CreatePassSession` answers `NotAuthorised` when nobody is signed in, and `UserNotMapped` when the external ID is empty. The first app's own action makes both checks itself as well, before it calls the library: not signed in returns `NotAuthorised`, and no external ID, or an empty one, returns `UserNotMapped`.

(**Not proved.** The name `StartPassSession` and steps 3 to 6 are this guide's. The first app to use the library has its own server action that does this, and no session has seen it.)

For this test the external ID is the email of the signed-in account, in lower case. That is why part 1 gave the test person that value. A real app can use any value that ODC and Verkada both hold, and an ID is the better choice. [The build sheet](server-connector.md#external-id) says why.

The app adds no settings. The three it needs came with the library, and the earlier fixed test user, the setting `VerkadaTestUserId`, is gone.

## 7. The test screen

**The `Door` structure.**

1. On the **Data** tab, right-click **Structures** and select **Add Structure**. Name it `Door`.
2. Right-click `Door` and select **Add Structure Attribute**. Add `Id`, `Name`, `Type`, `SectionName`, `BuildingId`, `FloorId` and `ImageUrl`, each Text.

**The screen.**

3. On the **Interface** tab, add an empty screen named `PassTest`. If the app opens on another screen, put a link to `PassTest` there.
4. Select the screen. In its properties, set **Accessible by** to **Authenticated users**.
5. Right-click the screen and choose **Add Local Variable**. Name it `Doors` and set its **Data Type** to **Door List** (choose **List**, then **Door**). Add a second one, `LastResult` (Text).

**Six screen actions.** For each, right-click the screen and choose **Add Client Action**. Drag the library's actions and the server actions in from the **Logic** tab.

Some steps say to add **the failure check**. It means these three steps, with the call's own name in place of `Configure`:

- Drag an **If** onto the line right after the call. Set **Condition** to `Configure.Success`. The next step goes on the **True** side.
- Drag an **Assign** beside the If and connect the **False** side to it. Row: `LastResult` = `"Configure: " + Configure.ErrorCode + " " + Configure.ErrorMessage`.
- Drag an **End** below that Assign and connect it.

Every screen action also gets **the error handler**, once:

- Drag an **Exception Handler** onto an empty part of the canvas and set its **Exception** to **All Exceptions**.
- Connect an **Assign** below it. Row: `LastResult` = `"Error: " + AllExceptions.ExceptionMessage`.
- Connect an **End** below that.

The library's client actions catch nothing for the app. Without the handler, a server action that cannot be reached, or door text that does not parse, leaves the screen as it was. OutSystems' page *Exception Handling Mechanism* says to handle an integration's failures with an All Exceptions handler.

**`CheckBuild`**

6. Drag `CheckPlugin` between **Start** and **End**.
7. Drag an **Assign** after it. Row: `LastResult` = `"Plugin: " + If(CheckPlugin.IsAvailable, "available", "missing") + " | SDK: " + If(CheckPlugin.SdkLinked, "linked", "not linked")`.

**`SetUpPhone`**

8. Drag these onto the line, in this order: `ClearConfiguration`, `GetPassConfig`, `GenerateChallenge`, `StartPassSession`, `Configure`, `FetchDoors`. Use the app's `StartPassSession` here, never the library's `CreatePassSession`.
9. Select `StartPassSession` and set `CodeChallenge` to `GenerateChallenge.CodeChallenge`.
10. Select `Configure`. Set `SdkToken` to `StartPassSession.SdkToken`, `ClientId` to `GetPassConfig.ClientId` and `Region` to `GetPassConfig.Region`.
11. Add the failure check after each call except `GetPassConfig`, five in all.
12. On the **True** side of the last If, drag a **JSON Deserialize**. Set **JSON String** to `FetchDoors.DoorsJson` and **Data Type** to **Door List**.
13. Drag an **Assign** after it, before **End**. Rows: `Doors` = `JSONDeserialize1.Data`, and `LastResult` = `"Set up OK: " + IntegerToText(JSONDeserialize1.Data.Length) + " doors"`. If your element has another name, use it.

`ClearConfiguration` comes first because the phone may hold a credential from an earlier run or another person. Pass `StartPassSession.SdkToken` straight into `Configure`, as step 10 does. Never assign it to a variable, show it or log it.

**`UnlockDoor`**

14. Right-click `UnlockDoor`, choose **Add Input Parameter** and name it `DoorId` (Text).
15. Drag `RemoteUnlock` between **Start** and **End**, and set its `DoorId` to `DoorId`.
16. Drag an **Assign** after it. Row: `LastResult` = `If(RemoteUnlock.Success, "Unlocked", "RemoteUnlock: " + RemoteUnlock.ErrorCode + " " + RemoteUnlock.ErrorMessage)`.

**`EnableBluetooth`**

17. Drag `RequestPermissions`. Leave its three inputs at `True`. Add the failure check.
18. On the **True** side, drag another **If** with the **Condition** `RequestPermissions.BluetoothStatus = "granted"`. On its **False** side, connect an **Assign** with the row `LastResult` = `"Bluetooth not allowed: " + RequestPermissions.BluetoothStatus`, then an **End**.
19. On its **True** side, drag `StartBle`. Set `NotificationTitle` to `"Pass Demo"` and `NotificationText` to `"Bluetooth door unlock is on"`. Add the failure check.
20. On the **True** side, drag `GetState`, then an **Assign** before **End**. Read `BleState` only from a `GetState` that runs after `StartBle`. One that ran earlier still reads `stopped`. Row: `LastResult` = `"BLE: " + GetState.BleState + " | BT: " + RequestPermissions.BluetoothStatus + " | Loc: " + RequestPermissions.LocationStatus + " | Notif: " + RequestPermissions.NotificationStatus`.

**`StopBluetooth`**

21. Drag `StopBle`, then an **Assign**. Row: `LastResult` = `If(StopBle.Success, "Bluetooth stopped", "StopBle: " + StopBle.ErrorCode + " " + StopBle.ErrorMessage)`.

**`ClearPhone`**

22. Drag `ClearConfiguration`, then an **Assign**. Row: `LastResult` = `If(ClearConfiguration.Success, "Phone cleared", "ClearConfiguration: " + ClearConfiguration.ErrorCode + " " + ClearConfiguration.ErrorMessage)`.

**The widgets.** Double-click the screen to open its design view.

23. Drag a **Button** onto the screen, change its text to `Check plugin`, and set its **On Click** to `CheckBuild`.
24. Add a second **Button**, `Set up this phone`, with **On Click** `SetUpPhone`.
25. Drag an **Expression** under them. Type `LastResult` and click **Done**.
26. Drag a **List** under the Expression and set its **Source** to `Doors`.
27. Drag an **Expression** into the List's item area. Type `Doors.Current.Name` and click **Done**. Drag a **Button** beside it and change its text to `Unlock`. Set the button's **On Click** to `UnlockDoor`, and in the `DoorId` box below it, type `Doors.Current.Id`.
28. Under the List, add three more buttons: `Turn on Bluetooth unlock` with **On Click** `EnableBluetooth`, `Stop Bluetooth unlock` with `StopBluetooth`, and `Clear this phone` with `ClearPhone`.
29. Check that the **TrueChange** tab shows no errors, and click **1-Click Publish**.

## 8. ODC Portal

**Setting values.**

1. In ODC Portal, select the app. On the **Configuration** tab, open **Settings**.
2. The list shows the three settings that came with the library. For each of these two, click the ellipsis, choose **Edit**, enter the value and click **Save**. `VerkadaClientId` waits for step 6.

   | Setting | Value |
   | --- | --- |
   | `VerkadaApiKey` | The API key from part 1 |
   | `VerkadaRegion` | Your region code, for example `AU` |

A new value takes effect the next time the app reads the setting. It needs no publish and no new package.

**The GitHub token.**

3. Select the app again and go to **Mobile distribution** > **Extensibility settings**. Edit `VerkadaGitHubToken` and paste the token from part 2. Only the Android build uses it. For an iOS-only app, enter `none`.

Replace the token here before it expires. Create a new package each time you change an extensibility setting.

**The package.**

4. On the app's page, open **Mobile distribution** and click **Create package**.
5. Choose these, then click **Create Android package**.

   | Option | Choose |
   | --- | --- |
   | **Build type** | **Debug** |
   | **App identifier** | Leave it as ODC set it, and copy it for step 6 |
   | **Mobile Apps Build Service (MABS) version** | **12.1**. **Always use the latest stable version** will move to MABS 13 once that is out of beta |
   | Mobile framework | **Capacitor**. The plugin does not support Cordova. An app that was built with Cordova before needs more: see `OS-MCO-40006` under [If something fails](#if-something-fails) |

6. While the package builds, go back to **Configuration** > **Settings** and give `VerkadaClientId` the **App identifier** from step 5, for example `com.example.passdemo`. It is a name that tells Verkada which app is calling, and the door test used the app's identifier.
7. When the build finishes, install the package on the phone from its download link, over any older copy. If the phone blocks the install, allow installs from unknown sources in its settings.

**An iPhone.** In step 5, click **Create iOS package** in place of the Android one. There are three ways to run the app on iOS.

| Way | It needs | Proved |
| --- | --- | --- |
| **Simulator** build type | A Mac with Xcode. No certificate and no profile | Yes. ODC built it on MABS 12.1, and on 18 Dec 2026 **Check plugin** passed in the iOS Simulator |
| **Development** build type | A paid Apple Developer Program membership, an Apple development certificate, and a development provisioning profile that you create by hand on Apple's developer site | Yes. On 21 Dec 2026 ODC built it, the IPA installed, the app opened, and the iPhone opened a door by tap and by Bluetooth |
| ODC's source code, built with Xcode on your Mac | A Mac with Xcode, Node.js and CocoaPods, and an Apple account. A free account will do | Yes, once. On 18 Dec 2026 the test app ran on an iPhone this way, with a free account |

**Simulator.** The package is a `.zip` with `App.app` inside. It runs on a Mac with Xcode: drag `App.app` onto the iOS Simulator to install it. That is enough to try **Check plugin**. The Simulator has no Bluetooth.

**Development.** OutSystems' page *Create mobile app package* has the steps. ODC signs the app with the certificate and the profile you upload, so the profile must be one you created yourself, in **Certificates, Identifiers & Profiles** on Apple's developer site. Apple opens that part of its site to paid members only. A profile that Xcode made will not do: ODC stops with `OS-MABS-SIG-40017`, "Signing settings require a manually managed profile". A free Apple account has no other kind. Apple's page *Developer account overview* says Xcode manages a free account's profiles.

**With a free Apple account**, build ODC's source code on a Mac. OutSystems' page *Using the Capacitor source code* has this route, for MABS 12 and later.

1. Create a package with the **Simulator** build type.
2. On that package, click the three dots beside **Package**, then **Source code**. OutSystems' page lists the packages under **View history**.
3. Unpack the download, a `.tar.gz`, into an empty folder that is in no repository. In that folder, run `npm install`.
4. In its `ios/App` folder, run `pod install`. OutSystems' page says the pods come installed, but the copy of Verkada's SDK that the build links does not. The plugin downloads it during `pod install`.
5. Open `ios/App/App.xcworkspace` in Xcode. Select the **App** target, and under **Signing & Capabilities** set your **Team**. Connect the iPhone, pick it, and run. The iPhone needs Developer Mode on. Apple's page *Enabling Developer Mode on a device* has the steps.
6. The first time, the iPhone will not open the app. On the phone, go to **Settings** > **General** > **VPN & Device Management**, tap the entry for your Apple account, and trust it. Then open the app.

On 18 Dec 2026 these steps put the test app on an iPhone 16 Pro. Steps 3 to 5 were run from the command line, with `npm install --ignore-scripts`, `pod install`, `xcodebuild` and `xcrun devicectl`, not in Xcode's window.

- **Xcode's Swift version picks the SDK.** `pod install` takes Verkada's SDK 0.5.3 when Swift is older than 6.3, as on MABS 12.1, and 1.0.5 from Swift 6.3. Only 0.5.3 has run on an iPhone. `xcrun swift --version` shows which Swift you have. To match ODC on a Mac with a newer Xcode, select an Xcode that has Swift 6.2 for `pod install` and for the build.
- **A free account's install lasts 7 days at most.** Apple's page *Developer account overview* says the profile expires 7 days after it is issued, and the app must then be built and installed again. It also allows a free account up to 3 devices, and up to 3 apps on a device.
- **This is a test route, not a package from ODC.** It puts your app and the plugin on an iPhone. It does not show ODC signing one. OutSystems' page says the source code is for inspection and debugging, and that changes to it do not go back to ODC.

**Treat the source code download of any build as secret.** If the app has the GitHub token of part 2, the download holds it in clear text. The iOS download checked on 18 Dec 2026 had it in `outsystems.config.json` at its top level, though an iOS build does not use the token. The Android build writes it into `variables.gradle` in the generated project. The token is not in the app. The build log did not show the token in the door test. An iOS download also holds Verkada's SDK, inside the built app that comes with it. Keep every download out of every repository.

Create a new package after any change to the plugin, a permission or a build setting. An over-the-air update does not carry those. It does carry the app's flows. So a phone with an old package, from before the plugin, gets the new flows and no plugin, which is why a real app shows a message to update when `CheckPlugin` fails.

## 9. Test at the door

Turn on the phone's Bluetooth. On Android, turn on its Location setting too.

| Step | Do this | It passes when |
| --- | --- | --- |
| 1 | Open the app and sign in. If it opens on another screen, tap your link to `PassTest` | The `PassTest` screen shows |
| 2 | Tap **Check plugin** | The screen shows `Plugin: available \| SDK: linked` |
| 3 | Tap **Set up this phone** | The screen shows `Set up OK: 2 doors`, with your own number of doors, and lists them |
| 4 | At the door, tap **Unlock** beside it | The screen shows `Unlocked` and the door opens |
| 5 | Tap **Turn on Bluetooth unlock** and allow each thing the phone asks for | The screen shows `BLE: running \| BT: granted \| Loc: granted \| Notif: granted`. Android shows a notification that stays |
| 6 | Walk to the reader with the phone unlocked and hold it near | The door opens |
| 7 | Tap **Stop Bluetooth unlock** | The screen shows `Bluetooth stopped`, and the notification goes |
| 8 | Tap **Clear this phone** | The screen shows `Phone cleared` |

- `Notif` reads `notApplicable` on an iPhone and on Android 12 or earlier. That is a pass.
- Tap **Set up this phone** each time the app starts. **Unlock** needs the doors loaded in the same run of the app, and so does **Turn on Bluetooth unlock** on an iPhone.
- **After step 7 the reader may still open the door on Android.** It did in the door test. `StopBle` is not yet a proved off switch there, and [the reference](reference.md#how-it-behaves) has the detail. Step 8 is the way to be sure Bluetooth unlock is off. After it, the phone needs set-up again before the next unlock.
- Steps 2 to 6 passed on Android on 18 Dec 2026, and on an iPhone on 21 Dec 2026 with an ODC Development package. Both runs used the earlier arrangement, with the server side in the app and one fixed Verkada user. Steps 7 and 8 on the iPhone were not run.

**Not tested yet.** Treat each of these as unknown until someone runs it.

- **The released library at a door.** The first app to use it reached `BLE: running` after set-up. Nobody has yet held that phone to a reader, closed the app and opened it again, or signed in as a person with no external ID in Verkada.
- **A locked iPhone at the reader.**
- **Android with the app closed,** unlocking while only its notification shows.
- **An Android build with code shrinking (R8) on.**
- **A second person on the same phone:** `ClearConfiguration`, then set-up for the new person.
- **Starting the app with no network.** An open point, from reading the first app's flow only: the read of the release switch on the server fails with no signal and ends set-up before `StartBle`. Nobody has run it, and nothing is fixed.
- **`StopBle` on Android** is still open: the reader opened after it in the first door test.

## If something fails

The text on the screen names the call that failed, then the error code, then the message. [The reference](reference.md#error-codes) explains every code.

| What you see | Likely cause | What to do |
| --- | --- | --- |
| The build cannot find the plugin | `PluginSource` | Check the address and the tag in the library's extensibility settings |
| The build stops with `OS-MCO-40006` | The app was built with Cordova before, and the app or another library it uses still has a Cordova-based extensibility configuration. A Capacitor app needs the universal schema in every one | Move each to the universal schema, with OutSystems' page *Migrate your Cordova-based schema to the universal schema*, or remove the library that has not moved |
| The Android build stops at "needs a GitHub token" | `VerkadaGitHubToken` has no value in ODC Portal, or the build action did not run | Part 8, step 3. Check `buildAction.json` is a resource with **Deploy to Target Directory** |
| The Android build stops with HTTP 401 from `maven.pkg.github.com` | The token is wrong, expired, or lacks `read:packages` | Make a new token and enter it in ODC Portal |
| The iOS build stops with `OS-MABS-SIG-40017` | The provisioning profile was made by Xcode. That is the only kind a free Apple account has | Part 8, under **An iPhone** |
| `Plugin: missing` | You are in a browser or the ODC preview, or the package was built with Cordova, or before the app used the library | Create a new package with **Capacitor** and install it |
| `Plugin: available \| SDK: not linked` | The build left Verkada's SDK out. That happens only when a build sets `VERKADA_PASS_STUB` or `verkadaPassStub`, and nothing in this guide sets them | Take `buildAction.json` and the JSON in part 3 again, unchanged, and create a new package |
| `StartPassSession: NotAuthorised` | Nobody is signed in | Sign in, then tap **Set up this phone** again |
| `StartPassSession: UserNotMapped` | The account has no email, or Verkada answered the look-up with HTTP 404: no person in Verkada has that external ID. In the released library a 404 from any of the three calls shows this way, so a misspelt address does too | Part 1, step 10. The two values must be exactly the same |
| `Error:` and a message | A server action could not be reached, or another exception reached the screen | Check the phone's connection and try again. Then read the message |
| `StartPassSession: UpstreamUnauthorized` | The released library gives this code when Verkada answers 401 or 403. `HttpStatus` is 0 for both, so it does not say which. The causes are those of the next two rows: a wrong or expired key, a missing permission, another region, or `GetApiToken` sent as a GET. With the handler of part 5, step 12, the same faults show as `UpstreamRejected` | Part 4, step 3. Then the key, its expiry, its permissions and its region: part 1, then part 8, step 2 |
| `StartPassSession: UpstreamRejected`, with 403 | `GetApiToken` is a GET, or the key lacks **Access Control** with **Read/Write**, or lacks the permission for the look-up, or belongs to another region than the host | Part 4, step 3. Then the key and the host in part 1 |
| `StartPassSession: UpstreamRejected`, with 401 | The API key is wrong or expired, or `VerkadaApiKey` has no value | Part 8, step 2 |
| `StartPassSession: UpstreamRejected`, with 400 or 404 | A method's address or a name in its request is misspelt. With the handler of part 5, step 12, a 404 from the look-up also shows this way, and then the external ID is not set in Verkada | Part 4, steps 9, 14 and 15, and part 5, steps 9 and 10. Then part 1, step 10 |
| `Configure: InvalidRegion` | `VerkadaRegion` has no value or is not one of the five codes, or is `OHIO` or `GOV` on an iPhone | Part 8, step 2 |
| `Configure: InvalidArgument` | `VerkadaClientId` has no value | Part 8, step 6 |
| `Configure:` with another code | The SDK token was used before or is more than a few minutes old, or `VerkadaRegion` is not the region the API key belongs to | Tap **Set up this phone** again. Then check `VerkadaRegion` |
| `Set up OK: 0 doors` | The test person has no access level that includes a door | Part 1, step 8 |
| `RemoteUnlock: DoorNotFound` or `RemoteUnlock: NotConfigured` | **Clear this phone** was tapped, or a later set-up failed, and the list still shows the old doors | Tap **Set up this phone**, then **Unlock** |
| `RemoteUnlock:` with another code | **Remote Unlock** is off for the door or the person, or the code names the cause, such as `NoScheduledAccess` or `OutsideGeofenceRegion` | Part 1, steps 7 and 9. Then the code in the reference |
| `Bluetooth not allowed: denied` or `Bluetooth not allowed: prompt` | The person refused a permission, or closed the phone's question | Tap the button again and allow it. If the phone no longer asks, allow the app Nearby devices or Bluetooth, and Location, in the phone's settings |
| `StartBle: NotReady` or `StartBle: NotConfigured` | The phone was cleared or never set up. On an iPhone, also when set-up has not run in this run of the app | Tap **Set up this phone** first |
| `BLE: running`, but `Loc` or `Notif` is not `granted` | That permission was refused. Without location the reader may not open. Without notifications Android can hide the notification | Allow it in the phone's settings, then tap the button again. `Notif: notApplicable` is a pass |
| `BLE: running`, but the reader does not open | Bluetooth unlock is off at one of the four levels, or the phone's Bluetooth or Location setting is off, or the phone is too far from the reader | Part 1, steps 5, 6, 7 and 9. Turn on the phone's Bluetooth and Location. On the door, check **Unlock Proximity**. Hold the phone closer |
| The reader still opens after **Stop Bluetooth unlock** | A known limit on Android | Tap **Clear this phone**. [The reference](reference.md#how-it-behaves) has the detail |
| The app cannot find the library, or a library change does not show | The library was not released, or the app has not taken the update | Part 5, steps 13 to 15. Then open the app in ODC Studio and take the update |

When you report an error, remove any key or token from it first.

## Before other people sign in

The test app is one screen of buttons. Change these before anyone else uses it.

1. **Choose the external ID.** The test used the account's email. Any value works that ODC and Verkada both hold, and an ID is the better choice. Keep reading it on the server, in the app's own server action, for the person who is signed in. [The reference](reference.md#people-in-verkada) lists what each person needs in Verkada.
2. **Set the phone up in one place.** Use the [set-up order for a real app](reference.md#set-up-the-phone-in-a-real-app): one client action, `SetUpPass`, run when the app is ready and after sign-in. It notices a phone that changes hands, with `GetState` and the `PassIsMine` check.
3. **Clear the phone at sign-out** with `ClearConfiguration`, and load the doors again when the app comes back to the front.
4. **Tell people why** before `RequestPermissions`. [The reference](reference.md#permissions) lists what each phone asks for.
5. **Know what the library leaves out.** It keeps no API token between calls, writes no audit row, sets no limit for each person, and has no action to turn a person's Bluetooth unlock on or off. [The build sheet](server-connector.md#what-the-library-leaves-out) says how an app can add them.
6. **Plan for expiry.** The API key and the GitHub token both end on the dates you set.
7. **Before a store release**, do the four things under [Before a store release](reference.md#before-a-store-release).
