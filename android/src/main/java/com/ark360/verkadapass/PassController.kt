package com.ark360.verkadapass

import android.app.Notification
import kotlinx.coroutines.CancellationException

/** Plugin logic above the SDK interface (SPEC-0003). Every method returns the JavaScript result shape. */
class PassController(
    private val sdk: PassSdk,
    private val hasBluetoothPermission: () -> Boolean,
    private val emit: (String, Map<String, Any>) -> Unit,
    private val log: (String) -> Unit,
) {
    @Volatile private var doors: Map<String, PassDoor> = emptyMap()
    @Volatile private var bleState = "stopped"
    @Volatile private var lastError: PassException? = null

    init {
        sdk.onLockState = { doorId, state, seconds ->
            emit("LockStateChanged", buildMap {
                put("DoorId", doorId)
                put("State", state.value)
                if (seconds != null) put("DurationSeconds", seconds)
            })
        }
    }

    suspend fun generateChallenge() = attempt("GenerateChallenge") {
        mapOf("CodeChallenge" to sdk.generateChallenge())
    }

    suspend fun configure(sdkToken: String?, clientId: String?, region: String?) = attempt("Configure") {
        if (sdkToken.isNullOrEmpty() || clientId.isNullOrEmpty()) {
            throw PassException(PassErrorCode.INVALID_ARGUMENT, "SdkToken and ClientId are required.")
        }
        val passRegion = PassRegion.entries.firstOrNull { it.name == region }
            ?: throw PassException(PassErrorCode.INVALID_REGION, "Region must be US, OHIO, EU, AU or GOV.")
        sdk.configure(sdkToken, clientId, passRegion)
        emptyMap()
    }

    suspend fun isConfigured() = attempt("IsConfigured", mapOf("IsConfigured" to false)) {
        mapOf("IsConfigured" to sdk.isConfigured())
    }

    suspend fun fetchDoors() = attempt("FetchDoors", mapOf("Doors" to emptyList<Any>(), "Stale" to false)) {
        requireConfigured()
        val list = sdk.fetchDoors()
        doors = list.doors.associateBy { it.id }
        buildMap {
            put("Doors", list.doors.map(::json))
            put("Stale", list.refreshFailure != null)
            if (list.refreshFailure != null) {
                val partial = PassException(PassErrorCode.PARTIAL_FETCH, list.refreshFailure)
                lastError = partial
                put("ErrorCode", partial.code.value)
                put("ErrorMessage", partial.message)
            }
        }
    }

    suspend fun startBle(notificationId: Int, notification: () -> Notification?) = attempt("StartBle") {
        requireLinked()
        if (!hasBluetoothPermission()) {
            setBleState("unauthorised")
            throw PassException(PassErrorCode.PERMISSION_DENIED, "Bluetooth permission is not granted.")
        }
        requireConfigured()
        setBleState("starting")
        try {
            sdk.start(notificationId, notification())
        } catch (error: Throwable) {
            setBleState("stopped")
            throw error
        }
        setBleState("running")
        emptyMap()
    }

    suspend fun stopBle() = attempt("StopBle") {
        sdk.stop()
        setBleState("stopped")
        emptyMap()
    }

    suspend fun remoteUnlock(doorId: String?) = attempt("RemoteUnlock") {
        if (doorId.isNullOrEmpty()) throw PassException(PassErrorCode.INVALID_ARGUMENT, "DoorId is required.")
        requireConfigured()
        val door = doors[doorId] ?: throw PassException(
            PassErrorCode.DOOR_NOT_FOUND, "DoorId is not in the last fetched list. Call FetchDoors first.",
        )
        sdk.unlock(door.handle)?.let { mapOf("DurationSeconds" to it) } ?: emptyMap()
    }

    suspend fun clearConfiguration() = attempt("ClearConfiguration") {
        requireLinked()
        doors = emptyMap()
        // The SDK stops Bluetooth itself (R07).
        try {
            sdk.clearConfiguration()
        } finally {
            setBleState("stopped")
        }
        emptyMap()
    }

    suspend fun state(): Map<String, Any> = buildMap {
        put("Success", true)
        // Verkada's service outlives the activity, so a reopened app can find it already running.
        put("BleState", if (bleState == "stopped" && sdk.isRunning()) "running" else bleState)
        put("IsConfigured", runCatching { sdk.isConfigured() }.getOrDefault(false))
        put("SdkLinked", sdk.isLinked)
        lastError?.let {
            put("LastErrorCode", it.code.value)
            put("LastErrorMessage", it.message)
        }
    }

    private suspend fun attempt(
        action: String,
        onFailure: Map<String, Any> = emptyMap(),
        body: suspend () -> Map<String, Any>,
    ): Map<String, Any> = try {
        val result = body()
        log("$action Success")
        mapOf<String, Any>("Success" to true) + result
    } catch (error: CancellationException) {
        throw error
    } catch (error: Throwable) {
        val failure = ErrorMapping.other(error)
        lastError = failure
        log("$action ${failure.code.value}")
        if (failure.code == PassErrorCode.AUTH_EXPIRED) emit("AuthExpired", emptyMap())
        onFailure + buildMap {
            put("Success", false)
            put("ErrorCode", failure.code.value)
            put("ErrorMessage", failure.message)
            failure.httpStatus?.let { put("HttpStatus", it) }
        }
    }

    private fun requireLinked() {
        if (!sdk.isLinked) {
            throw PassException(PassErrorCode.SDK_UNAVAILABLE, "The Verkada Pass SDK is not linked into this build.")
        }
    }

    private suspend fun requireConfigured() {
        requireLinked()
        if (!sdk.isConfigured()) throw ErrorMapping.notConfigured()
    }

    private fun setBleState(state: String) {
        if (bleState == state) return
        bleState = state
        emit("BleStateChanged", mapOf("State" to state))
    }

    private fun json(door: PassDoor): Map<String, Any> = buildMap {
        put("Id", door.id)
        put("Name", door.name)
        put("Type", door.type)
        put("SectionName", door.sectionName)
        door.buildingId?.let { put("BuildingId", it) }
        door.floorId?.let { put("FloorId", it) }
        door.imageUrl?.let { put("ImageUrl", it) }
    }
}
