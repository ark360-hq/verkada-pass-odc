# Developer guide: Verkada Pass in ODC

One path, in order, from an empty ODC environment to a phone that opens a Verkada door. Follow it from top to bottom. It is for plugin v0.1.2 and MABS 12.1 (SPEC-0004). MABS 13 is a beta and is not supported yet.

You build a mobile library that wraps the plugin, and a small test app with one screen. On 18 Dec 2026 an Android phone opened a door at a reader this way, by tap and by Bluetooth. On 21 Dec 2026 an iPhone did the same, on a Development package that ODC built. Steps marked **not proved** were not part of those tests. Every step for the `PassTester` role is one of them. So are **Stop Bluetooth unlock** and **Clear this phone** on the iPhone, and a locked iPhone at the reader.

| Part | You end with |
| --- | --- |
| [1. Verkada Command](#1-verkada-command) | An API key, a test door and a test person |
| [2. GitHub token](#2-github-token-android-only) | A token for the Android build |
| [3. The library](#3-the-library) | `VerkadaPass`, with twelve client actions, released |
| [4. The app](#4-the-app) | `Pass Demo`, with the library's actions, a role and four settings |
| [5. Calls to Verkada](#5-calls-to-verkada) | Two REST methods |
| [6. Server actions](#6-server-actions) | `GetPassConfig` and `CreatePassSession` |
| [7. The test screen](#7-the-test-screen) | One screen with six buttons |
| [8. ODC Portal](#8-odc-portal) | Setting values, your access, and the app on a phone |
| [9. Test at the door](#9-test-at-the-door) | A door that opens |
| [If something fails](#if-something-fails) | The cause of each failure seen so far |
| [Before other people sign in](#before-other-people-sign-in) | What to change for a real app |

Two more pages: [reference.md](reference.md) lists every action, error code and permission, and [server-connector.md](server-connector.md) is the finished server side.

## What you need

- **ODC.** An organisation where you can create a library and an app, release a library, create mobile packages, and in ODC Portal change an app's settings and give an account a role. ODC Studio installed.
- **Verkada.** An organisation with Access, a Verkada reader on a test door, and an Org Admin. Only an Org Admin can create an API key. In the door test, Verkada did not have to turn anything on for the organisation first. The test also needs a person with an email address, and an access group and an access level to give them the door. Part 1 uses ones you already have. Verkada's help pages say how to create them.
- **A phone.** Android 9 or later for the first test. An iPhone needs iOS 15 or later. For ODC to build for an iPhone you also need a paid Apple Developer Program membership. With a free Apple account you can build ODC's source code on a Mac instead ([part 8](#8-odc-portal)).
- **For Android, a GitHub account.** The build downloads Verkada's Android SDK from GitHub, which asks for a login.

Three secrets pass through your hands. Each has one home.

| Secret | Its only home |
| --- | --- |
| Verkada API key | The secret setting `VerkadaApiKey`, typed in ODC Portal in [part 8](#8-odc-portal). Never ODC Studio, the mobile app, a screenshot or an error report |
| GitHub token | The extensibility setting `VerkadaGitHubToken`, typed in ODC Portal in part 8 |
| SDK token | Nowhere. It goes from the server action straight into `Configure`, and works once |

Labels in ODC Studio and ODC Portal are the ones in OutSystems' documentation or the ones used in the door test. If a click does not match what you see, note the part and step number.

## 1. Verkada Command

The labels here are from Verkada's help pages.

**The API key.** An Org Admin does this.

1. In Verkada Command, open the **Verkada API** tab on the Organization Settings page, and click **+ New API Key**.
2. Give the key a name. Under **Endpoints**, choose **Access Control** and **Read/Write**.
3. Set an **Expiration**, and generate the key.
4. Copy the key into a password manager now. Command shows it once.

There is no Pass SDK permission to choose. The door test ran on a key with Access Control. A key's permissions cannot be changed later. If this key will also serve the finished server side, choose **Core** with **Read-Only** as well. That is the likely permission for its look-up of people, and [its settings](server-connector.md#settings) say more.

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
10. Get the person's Verkada user ID. If someone else set the person up, ask them for it, as the door test did. Otherwise, Verkada's help page gives a way to find it: in **User access** > **Users**, click **Export** > **Export Users**, and read the `userId` column of the file. Delete the file afterwards, because it lists everyone. (The export is **not proved**. Nobody here has tried it.)

| If this is missing | You will see |
| --- | --- |
| An access level that includes the door | Set-up passes with `0 doors`. It is not an error |
| **Remote Unlock** on the door or on the person | The **Unlock** button fails |
| Bluetooth unlock at any of the four levels: organisation, site, door, person | Bluetooth runs, but the reader does not open |

## 2. GitHub token (Android only)

1. On GitHub, create a **personal access token (classic)** with only the `read:packages` scope, and an expiry date. Use it for nothing else.
2. Keep it in a password manager until [part 8](#8-odc-portal).

Skip this part for an app that is only ever built for iOS. The iOS build downloads its SDK with no login.

## 3. The library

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

**Add the twelve client actions.** Each one is a client action with one JavaScript element. Do steps 7 to 14 for each row of the table.

| Action and file | Inputs | Outputs, besides the three in step 10 |
| --- | --- | --- |
| `CheckPlugin` | none | `IsAvailable` (Boolean), `SdkLinked` (Boolean) |
| `IsConfigured` | none | `IsConfigured` (Boolean) |
| `GenerateChallenge` | none | `CodeChallenge` (Text) |
| `Configure` | `SdkToken`, `ClientId`, `Region` (Text) | none |
| `FetchDoors` | none | `DoorsJson` (Text), `Stale` (Boolean) |
| `RequestPermissions` | `Bluetooth`, `Location`, `Notifications` (Boolean, not mandatory, default `True`) | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` (Text) |
| `GetPermissionStatus` | none | `BluetoothStatus`, `LocationStatus`, `NotificationStatus` (Text) |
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

The door test built ten of the twelve. `IsConfigured` and `GetPermissionStatus` follow the same steps and are **not proved** in ODC. The test screen does not use them. A real app does.

**Publish and release.**

15. Check that the **TrueChange** tab shows no errors, and click **1-Click Publish**.
16. Click **Release Library** in ODC Studio. The release continues in ODC Portal. You can also start it there: go to **Apps**, choose **Library** in the dropdown, open the dropdown beside the library's name and select **Release Library**.
17. In ODC Portal, click **Release library**. Select the newest revision and click **Continue**. Enter a version number, for example `0.1.2`, and release notes. Both are required. Click **Continue**, then **Release library**.

An app cannot use a library that has never been released. After each later change to the library, publish it, release it again, and take the update that ODC Studio offers when you next open the app.

## 4. The app

1. In ODC Portal, click **Create** and choose **Mobile app**. Name it `Pass Demo`. ODC Studio opens.
2. Click the **Add public elements** icon on the top toolbar (Ctrl+Q, or Cmd+D on a Mac). Select the twelve client actions of `VerkadaPass` and click **Add**. ODC has also called this window **Add shared elements**.
3. On the **Logic** tab, right-click **Roles** and select **Add Role**. Name it `PassTester`. (**Not proved.** The door test had no role.)
4. On the **Data** tab, right-click **Settings** and choose **Add Setting**. Add these four, all Text.

   | Setting | Set in ODC Studio |
   | --- | --- |
   | `VerkadaApiKey` | **Is secret** to **Yes**. No default |
   | `VerkadaRegion` | No default. In part 8 you give it your region code |
   | `VerkadaClientId` | No default. In part 8 you give it the app's identifier |
   | `VerkadaTestUserId` | No default. **For this test only** |

The values go in through ODC Portal in [part 8](#8-odc-portal), so no key and no real person's ID is saved with the app.

`VerkadaTestUserId` is a shortcut. With it, the app sets up every phone as the one test person, so anyone who can run the server action gets that person's doors. The `PassTester` role keeps that to you. [Before other people sign in](#before-other-people-sign-in) says what replaces it.

## 5. Calls to Verkada

Do not type the API key into ODC Studio. The example JSON below is all the window needs, so leave its **Test** tab alone. Parts 5 to 7 are built in `Pass Demo`, not in the library.

In the addresses below, use the host for your region from [part 1](#1-verkada-command). The examples are for Australia.

**`GetApiToken`**

1. On the **Logic** tab, open the **Integrations** folder, right-click **REST** and choose **Consume REST API**.
2. Choose **Add single method** and click **Continue**.
3. Set the method to **POST** and the **Method URL** to your host and `/token`, for example `https://api.au.verkada.com/token`. It must be POST. Verkada answers a GET with HTTP 403.
4. On the **Body** tab, leave **Request** empty. In **Response**, paste `{"token":"abc"}`.
5. Click **OK**. ODC may label this button **Finish**.
6. Rename the new REST API to `VerkadaApi` and its method to `GetApiToken` (right-click, **Rename**).
7. Right-click `GetApiToken`, choose **Add Input Parameter** and name it `XApiKey` (Text). In its properties, set **Send In** to **Header** and **Name in Request** to `x-api-key`.

**`CreateSdkToken`**

8. Right-click `VerkadaApi` and choose **Add REST API Method**. Choose **Add single method** if ODC asks.
9. Set the method to **POST** and the **Method URL** to your host and `/v2/access/user/pass/sdk_token`, for example `https://api.au.verkada.com/v2/access/user/pass/sdk_token`.
10. On the **Body** tab, paste `{"user_id":"abc","code_challenge":"abc"}` in **Request** and `{"sdk_token":"abc"}` in **Response**.
11. Click **OK** or **Finish**, and rename the method to `CreateSdkToken`.
12. Right-click `CreateSdkToken`, choose **Add Input Parameter** and name it `XVerkadaAuth` (Text). Set **Send In** to **Header** and **Name in Request** to `x-verkada-auth`.

## 6. Server actions

**`GetPassConfig`**

1. On the **Logic** tab, right-click **Server Actions** and choose **Add Server Action**. Name it `GetPassConfig`.
2. Add the output parameters `Region` and `ClientId`, both Text.
3. Open it and drag an **Assign** between **Start** and **End**. Rows: `Region` = `Settings.VerkadaRegion`, and `ClientId` = `Settings.VerkadaClientId`. If ODC writes a setting differently, pick it in the expression editor.

**`CreatePassSession`**

4. Add a server action `CreatePassSession`, with the input `CodeChallenge` (Text) and the outputs `SdkToken` (Text), `Success` (Boolean), `ErrorCode` (Text) and `ErrorMessage` (Text).
5. Open it. Drag an **If** onto the line after **Start**, and set **Condition** to `CheckPassTesterRole()`. (**Not proved.** The door test had no role check. It is here because of the shortcut in part 4.)
6. Drag an **Assign** beside the If and connect the **False** side to it. Rows: `ErrorCode` = `"NotAuthorised"`, and `ErrorMessage` = `"This account does not have the PassTester role."`. Drag an **End** below it and connect it.
7. On the **True** side, drag `GetApiToken` from the **Logic** tab. Set `XApiKey` to `Settings.VerkadaApiKey`.
8. Drag `CreateSdkToken` after it. Set `XVerkadaAuth` to `GetApiToken.Response.Token`. Expand its **Request** and set `User_id` to `Settings.VerkadaTestUserId` and `Code_challenge` to `CodeChallenge`. If ODC spelled a name differently, pick it in the expression editor.
9. Drag an **Assign** after it, before **End**. Rows: `SdkToken` = `CreateSdkToken.Response.Sdk_token`, and `Success` = `True`.
10. Drag an **Exception Handler** onto an empty part of the canvas, and set its **Exception** to **All Exceptions**. Connect an **Assign** below it, with the rows `Success` = `False`, `ErrorCode` = `"UpstreamRejected"` and `ErrorMessage` = `AllExceptions.ExceptionMessage`. Connect an **End** below that.

ODC raises an exception when Verkada answers with a failure, so the handler is where a wrong key or user ID shows up. The message carries the HTTP status.

Return nothing else from Verkada. The API key and the API token stay on the server.

## 7. The test screen

**The `Door` structure.**

1. On the **Data** tab, right-click **Structures** and select **Add Structure**. Name it `Door`.
2. Right-click `Door` and select **Add Structure Attribute**. Add `Id`, `Name`, `Type`, `SectionName`, `BuildingId`, `FloorId` and `ImageUrl`, each Text.

**The screen.**

3. On the **Interface** tab, add an empty screen named `PassTest`. If the app opens on another screen, put a link to `PassTest` there.
4. Select the screen. In its properties, set **Accessible by** to **Authenticated users**, and under **Authorization** tick `PassTester`. (**Not proved.**)
5. Right-click the screen and choose **Add Local Variable**. Name it `Doors` and set its **Data Type** to **Door List** (choose **List**, then **Door**). Add a second one, `LastResult` (Text).

**Six screen actions.** For each, right-click the screen and choose **Add Client Action**. Drag the library's actions and the server actions in from the **Logic** tab.

Some steps say to add **the failure check**. It means these three steps, with the call's own name in place of `Configure`:

- Drag an **If** onto the line right after the call. Set **Condition** to `Configure.Success`. The next step goes on the **True** side.
- Drag an **Assign** beside the If and connect the **False** side to it. Row: `LastResult` = `"Configure: " + Configure.ErrorCode + " " + Configure.ErrorMessage`.
- Drag an **End** below that Assign and connect it.

**`CheckBuild`**

6. Drag `CheckPlugin` between **Start** and **End**.
7. Drag an **Assign** after it. Row: `LastResult` = `"Plugin: " + If(CheckPlugin.IsAvailable, "available", "missing") + " | SDK: " + If(CheckPlugin.SdkLinked, "linked", "not linked")`.

**`SetUpPhone`**

8. Drag these onto the line, in this order: `ClearConfiguration`, `GetPassConfig`, `GenerateChallenge`, `CreatePassSession`, `Configure`, `FetchDoors`.
9. Select `CreatePassSession` and set `CodeChallenge` to `GenerateChallenge.CodeChallenge`.
10. Select `Configure`. Set `SdkToken` to `CreatePassSession.SdkToken`, `ClientId` to `GetPassConfig.ClientId` and `Region` to `GetPassConfig.Region`.
11. Add the failure check after each call except `GetPassConfig`, five in all.
12. On the **True** side of the last If, drag a **JSON Deserialize**. Set **JSON String** to `FetchDoors.DoorsJson` and **Data Type** to **Door List**.
13. Drag an **Assign** after it, before **End**. Rows: `Doors` = `JSONDeserialize1.Data`, and `LastResult` = `"Set up OK: " + IntegerToText(JSONDeserialize1.Data.Length) + " doors"`. If your element has another name, use it.

`ClearConfiguration` comes first because the phone may hold a credential from an earlier run or another person. Pass `CreatePassSession.SdkToken` straight into `Configure`, as step 10 does. Never assign it to a variable, show it or log it.

**`UnlockDoor`**

14. Right-click `UnlockDoor`, choose **Add Input Parameter** and name it `DoorId` (Text).
15. Drag `RemoteUnlock` between **Start** and **End**, and set its `DoorId` to `DoorId`.
16. Drag an **Assign** after it. Row: `LastResult` = `If(RemoteUnlock.Success, "Unlocked", "RemoteUnlock: " + RemoteUnlock.ErrorCode + " " + RemoteUnlock.ErrorMessage)`.

**`EnableBluetooth`**

17. Drag `RequestPermissions`. Leave its three inputs at `True`. Add the failure check.
18. On the **True** side, drag another **If** with the **Condition** `RequestPermissions.BluetoothStatus = "granted"`. On its **False** side, connect an **Assign** with the row `LastResult` = `"Bluetooth not allowed: " + RequestPermissions.BluetoothStatus`, then an **End**.
19. On its **True** side, drag `StartBle`. Set `NotificationTitle` to `"Pass Demo"` and `NotificationText` to `"Bluetooth door unlock is on"`. Add the failure check.
20. On the **True** side, drag `GetState`, then an **Assign** before **End**. Row: `LastResult` = `"BLE: " + GetState.BleState + " | BT: " + RequestPermissions.BluetoothStatus + " | Loc: " + RequestPermissions.LocationStatus + " | Notif: " + RequestPermissions.NotificationStatus`.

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
2. For each of these three settings, click the ellipsis, choose **Edit**, enter the value and click **Save**. `VerkadaClientId` waits for step 8.

   | Setting | Value |
   | --- | --- |
   | `VerkadaApiKey` | The API key from part 1 |
   | `VerkadaRegion` | Your region code, for example `AU` |
   | `VerkadaTestUserId` | The test person's user ID from part 1 |

A new value takes effect the next time the app reads the setting. It needs no publish and no new package.

**Your access.** (**Not proved.**) Do this before you first sign in on the phone. OutSystems says an account that is already signed in must sign out and in again before a new role counts.

3. Go to **Management** > **Govern** > **Users** and click the row of the account you will sign in with on the phone.
4. On the **End-user access** tab, click **Manage roles**. Search for `Pass Demo`, tick `PassTester` for the **Development** stage, and save.

**The GitHub token.**

5. Select the app again and go to **Mobile distribution** > **Extensibility settings**. Edit `VerkadaGitHubToken` and paste the token from part 2. For an iOS-only app, enter `none`.

Replace the token here before it expires. Create a new package each time you change an extensibility setting.

**The package.**

6. On the app's page, open **Mobile distribution** and click **Create package**.
7. Choose these, then click **Create Android package**.

   | Option | Choose |
   | --- | --- |
   | **Build type** | **Debug** |
   | **App identifier** | Leave it as ODC set it, and copy it for step 8 |
   | **Mobile Apps Build Service (MABS) version** | **12.1**. **Always use the latest stable version** will move to MABS 13 once that is out of beta |
   | Mobile framework | **Capacitor**. The plugin does not support Cordova |

8. While the package builds, go back to **Configuration** > **Settings** and give `VerkadaClientId` the **App identifier** from step 7, for example `com.example.passdemo`. It is a name that tells Verkada which app is calling, and the door test used the app's identifier.
9. When the build finishes, install the package on the phone from its download link, over any older copy. If the phone blocks the install, allow installs from unknown sources in its settings.

**An iPhone.** In step 7, click **Create iOS package** in place of the Android one. There are three ways to run the app on iOS.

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

Create a new package after any change to the plugin, a permission or a build setting. An over-the-air update does not carry those.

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
- Steps 2 to 6 passed on Android on 18 Dec 2026, and on an iPhone on 21 Dec 2026 with an ODC Development package. Steps 7 and 8 on the iPhone, and a locked iPhone at the reader, were not run.

## If something fails

The text on the screen names the call that failed, then the error code, then the message. [The reference](reference.md#error-codes) explains every code.

| What you see | Likely cause | What to do |
| --- | --- | --- |
| The build cannot find the plugin | `PluginSource` | Check the address and the tag in the library's extensibility settings |
| The Android build stops at "needs a GitHub token" | `VerkadaGitHubToken` has no value in ODC Portal, or the build action did not run | Part 8, step 5. Check `buildAction.json` is a resource with **Deploy to Target Directory** |
| The Android build stops with HTTP 401 from `maven.pkg.github.com` | The token is wrong, expired, or lacks `read:packages` | Make a new token and enter it in ODC Portal |
| The iOS build stops with `OS-MABS-SIG-40017` | The provisioning profile was made by Xcode. That is the only kind a free Apple account has | Part 8, under **An iPhone** |
| `Plugin: missing` | You are in a browser or the ODC preview, or the package was built with Cordova, or before the app used the library | Create a new package with **Capacitor** and install it |
| `Plugin: available \| SDK: not linked` | The build left Verkada's SDK out. That happens only when a build sets `VERKADA_PASS_STUB` or `verkadaPassStub`, and nothing in this guide sets them | Take `buildAction.json` and the JSON in part 3 again, unchanged, and create a new package |
| After sign-in the `PassTest` screen does not show, or `CreatePassSession: NotAuthorised` | Your account does not have `PassTester` for this stage, or it got the role after you signed in | Part 8, steps 3 and 4. Then sign out and in. The test screen has no sign-out button, so clear the app's storage in the phone's settings, or delete the app and install it again |
| `CreatePassSession: UpstreamRejected`, with 403 | `GetApiToken` is a GET, or the key lacks **Access Control** with **Read/Write**, or the key belongs to another region than the host | Part 5, step 3. Then the key and the host in part 1 |
| `CreatePassSession: UpstreamRejected`, with 401 | The API key is wrong or expired, or `VerkadaApiKey` has no value | Part 8, step 2 |
| `CreatePassSession: UpstreamRejected`, with 400 or 404 | `VerkadaTestUserId` is not a Verkada user ID, or the method's address or a name in its request is misspelt | Part 1, step 10. Then part 5, steps 9 and 10, and part 6, step 8 |
| `Configure: InvalidRegion` | `VerkadaRegion` has no value or is not one of the five codes, or is `OHIO` or `GOV` on an iPhone | Part 8, step 2 |
| `Configure: InvalidArgument` | `VerkadaClientId` has no value | Part 8, step 8 |
| `Configure:` with another code | The SDK token was used before or is more than a few minutes old, or `VerkadaRegion` is not the region the API key belongs to | Tap **Set up this phone** again. Then check `VerkadaRegion` |
| `Set up OK: 0 doors` | The test person has no access level that includes a door | Part 1, step 8 |
| `RemoteUnlock: DoorNotFound` or `RemoteUnlock: NotConfigured` | **Clear this phone** was tapped, or a later set-up failed, and the list still shows the old doors | Tap **Set up this phone**, then **Unlock** |
| `RemoteUnlock:` with another code | **Remote Unlock** is off for the door or the person, or the code names the cause, such as `NoScheduledAccess` or `OutsideGeofenceRegion` | Part 1, steps 7 and 9. Then the code in the reference |
| `Bluetooth not allowed: denied` or `Bluetooth not allowed: prompt` | The person refused a permission, or closed the phone's question | Tap the button again and allow it. If the phone no longer asks, allow the app Nearby devices or Bluetooth, and Location, in the phone's settings |
| `StartBle: NotReady` or `StartBle: NotConfigured` | The phone was cleared or never set up. On an iPhone, also when set-up has not run in this run of the app | Tap **Set up this phone** first |
| `BLE: running`, but `Loc` or `Notif` is not `granted` | That permission was refused. Without location the reader may not open. Without notifications Android can hide the notification | Allow it in the phone's settings, then tap the button again. `Notif: notApplicable` is a pass |
| `BLE: running`, but the reader does not open | Bluetooth unlock is off at one of the four levels, or the phone's Bluetooth or Location setting is off, or the phone is too far from the reader | Part 1, steps 5, 6, 7 and 9. Turn on the phone's Bluetooth and Location. On the door, check **Unlock Proximity**. Hold the phone closer |
| The reader still opens after **Stop Bluetooth unlock** | A known limit on Android | Tap **Clear this phone**. [The reference](reference.md#how-it-behaves) has the detail |
| The app cannot find the library, or a library change does not show | The library was not released, or the app has not taken the update | Part 3, steps 15 to 17. Then open the app in ODC Studio and take the update |

When you report an error, remove any key or token from it first.

## Before other people sign in

The test app sets up every phone as one test person. Change these before anyone else uses it.

1. **Delete `VerkadaTestUserId`.** Build the finished server side from [server-connector.md](server-connector.md). It finds each signed-in person in Verkada by their external ID, keeps the API token for 25 minutes, and writes an audit row. [The reference](reference.md#people-in-verkada) lists what each person needs in Verkada.
2. **Notice when a phone changes hands.** Use the [set-up order for a real app](reference.md#set-up-the-phone-in-a-real-app). It adds `CheckPlugin`, `IsConfigured` and the `PassIsMine` check.
3. **Clear the phone at sign-out** with `ClearConfiguration`, and load the doors again when the app comes back to the front.
4. **Tell people why** before `RequestPermissions`. [The reference](reference.md#permissions) lists what each phone asks for.
5. **Replace the `PassTester` role** with the roles your app uses. Keep a check for a signed-in person in `CreatePassSession`.
6. **Plan for expiry.** The API key and the GitHub token both end on the dates you set.
7. **Before a store release**, do the four things under [Before a store release](reference.md#before-a-store-release).
