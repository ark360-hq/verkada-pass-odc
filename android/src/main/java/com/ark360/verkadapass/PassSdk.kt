package com.ark360.verkadapass

import android.app.Notification

enum class PassRegion { US, OHIO, EU, AU, GOV }

enum class PassLockState(val value: String) { LOCKED("locked"), UNLOCKING("unlocking"), UNLOCKED("unlocked") }

data class PassDoor(
    val id: String,
    val name: String,
    val type: String,
    val sectionName: String,
    val buildingId: String?,
    val floorId: String?,
    val imageUrl: String?,
    /** The SDK's own row object. Unlock needs it back. */
    val handle: Any,
)

/** [refreshFailure] is set when the SDK returned its cached list after a failed refresh. */
data class PassDoorList(val doors: List<PassDoor>, val refreshFailure: String? = null)

/** Everything the plugin needs from the Verkada SDK (ADR-0003). Failures are thrown as [PassException]. */
interface PassSdk {
    val isLinked: Boolean
    var onLockState: ((doorId: String, state: PassLockState, seconds: Int?) -> Unit)?

    suspend fun isConfigured(): Boolean
    suspend fun generateChallenge(): String
    suspend fun configure(sdkToken: String, clientId: String, region: PassRegion)
    suspend fun fetchDoors(): PassDoorList
    suspend fun start(notificationId: Int, notification: Notification?)
    suspend fun stop()

    /** Whether the SDK's Bluetooth service is running, even if an earlier activity started it. */
    fun isRunning(): Boolean
    suspend fun unlock(handle: Any): Int?
    suspend fun clearConfiguration()
}
