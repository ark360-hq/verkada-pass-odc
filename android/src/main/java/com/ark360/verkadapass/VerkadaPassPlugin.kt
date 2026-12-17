package com.ark360.verkadapass

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

@CapacitorPlugin(
    name = "VerkadaPass",
    permissions = [
        Permission(
            alias = VerkadaPassPlugin.BLUETOOTH,
            strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_ADVERTISE],
        ),
        // Android 12 and later ignores a request for fine location that does not also ask for coarse.
        Permission(
            alias = VerkadaPassPlugin.LOCATION,
            strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION],
        ),
        Permission(alias = VerkadaPassPlugin.NOTIFICATIONS, strings = [Manifest.permission.POST_NOTIFICATIONS]),
    ],
)
class VerkadaPassPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private lateinit var controller: PassController
    private val bluetooth = bluetoothAlias(Build.VERSION.SDK_INT)

    override fun load() {
        controller = PassController(
            sdk = PassSdkFactory.create(context.applicationContext, scope),
            hasBluetoothPermission = { status(bluetooth) == "granted" },
            emit = { name, payload -> notifyListeners(name, toJs(payload)) },
            log = { Log.i(TAG, it) },
        )
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun GenerateChallenge(call: PluginCall) = run(call) { controller.generateChallenge() }

    @PluginMethod
    fun Configure(call: PluginCall) = run(call) {
        controller.configure(call.getString("SdkToken"), call.getString("ClientId"), call.getString("Region"))
    }

    @PluginMethod
    fun IsConfigured(call: PluginCall) = run(call) { controller.isConfigured() }

    @PluginMethod
    fun FetchDoors(call: PluginCall) = run(call) { controller.fetchDoors() }

    @PluginMethod
    fun RequestPermissions(call: PluginCall) {
        val asked = buildSet {
            if (call.getBoolean("Bluetooth", false) == true) add(bluetooth)
            if (call.getBoolean("Location", false) == true) add(LOCATION)
            if (call.getBoolean("Notifications", false) == true && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(NOTIFICATIONS)
        }.filter { status(it) != "granted" }
        if (asked.isEmpty()) call.resolve(permissionStatus()) else requestPermissionForAliases(asked.toTypedArray(), call, "permissionsAnswered")
    }

    @PermissionCallback
    private fun permissionsAnswered(call: PluginCall) = call.resolve(permissionStatus())

    @PluginMethod
    fun GetPermissionStatus(call: PluginCall) = call.resolve(permissionStatus())

    @PluginMethod
    fun StartBle(call: PluginCall) = run(call) {
        controller.startBle(NOTIFICATION_ID) {
            notification(call.getString("NotificationTitle"), call.getString("NotificationText"))
        }
    }

    @PluginMethod
    fun StopBle(call: PluginCall) = run(call) { controller.stopBle() }

    @PluginMethod
    fun RemoteUnlock(call: PluginCall) = run(call) { controller.remoteUnlock(call.getString("DoorId")) }

    @PluginMethod
    fun ClearConfiguration(call: PluginCall) = run(call) { controller.clearConfiguration() }

    @PluginMethod
    fun GetState(call: PluginCall) = run(call) { controller.state() }

    private fun run(call: PluginCall, body: suspend () -> Map<String, Any>) {
        scope.launch { call.resolve(toJs(body())) }
    }

    private fun permissionStatus() = toJs(
        mapOf(
            "Success" to true,
            "BluetoothStatus" to status(bluetooth),
            "LocationStatus" to status(LOCATION),
            "NotificationStatus" to status(NOTIFICATIONS),
        ),
    )

    private fun status(alias: String): String {
        if (alias == NOTIFICATIONS && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return "notApplicable"
        return when (getPermissionState(alias)) {
            PermissionState.GRANTED -> "granted"
            PermissionState.DENIED -> "denied"
            else -> "prompt"
        }
    }

    private fun notification(title: String?, text: String?): Notification {
        val appName = context.applicationInfo.loadLabel(context.packageManager).toString()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.getSystemService(NotificationManager::class.java)
                .createNotificationChannel(NotificationChannel(CHANNEL_ID, appName, NotificationManager.IMPORTANCE_LOW))
        }
        return NotificationCompat.Builder(context, CHANNEL_ID)
            .setContentTitle(title?.takeIf { it.isNotEmpty() } ?: appName)
            .setContentText(text.orEmpty())
            .setSmallIcon(context.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_lock_lock)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .build()
    }

    private fun toJs(map: Map<*, *>): JSObject = JSObject().apply {
        map.forEach { (key, value) ->
            put(key as String, if (value is List<*>) JSArray(value.map { toJs(it as Map<*, *>) }) else value)
        }
    }

    internal companion object {
        const val BLUETOOTH = "bluetooth"
        const val LOCATION = "location"
        const val NOTIFICATIONS = "notifications"
        const val CHANNEL_ID = "verkada_pass_ble"
        const val NOTIFICATION_ID = 0x5650
        const val TAG = "VerkadaPass"

        /** Before Android 12 Bluetooth is granted at install, but the system hides readers until location is allowed (R13). */
        fun bluetoothAlias(sdkInt: Int) = if (sdkInt >= Build.VERSION_CODES.S) BLUETOOTH else LOCATION
    }
}
