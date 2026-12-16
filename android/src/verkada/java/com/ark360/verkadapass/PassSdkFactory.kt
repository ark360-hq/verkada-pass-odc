package com.ark360.verkadapass

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.Notification
import android.content.Context
import androidx.work.WorkerFactory
import com.verkada.android.pass.sdk.ble.VerkadaPassBle
import com.verkada.android.pass.sdk.data.api.models.DoorRow
import com.verkada.android.pass.sdk.data.api.models.DoorSection
import com.verkada.android.pass.sdk.data.api.models.Shard
import com.verkada.android.pass.sdk.data.api.results.ClearConfigurationError
import com.verkada.android.pass.sdk.data.api.results.ConfigureError
import com.verkada.android.pass.sdk.data.api.results.FetchDevicesError
import com.verkada.android.pass.sdk.data.api.results.RemoteUnlockError
import com.verkada.android.pass.sdk.data.api.results.StartError
import com.verkada.android.pass.sdk.data.api.results.onFailure
import com.verkada.android.pass.sdk.data.api.results.onSuccess
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.launch

object PassSdkFactory {
    fun create(context: Context, scope: CoroutineScope): PassSdk = VerkadaPassSdkAdapter(context, scope)
    fun workerFactory(context: Context): WorkerFactory? = VerkadaPassBle.workerFactory(context)
}

/**
 * The only source that imports the Verkada SDK (ADR-0003).
 *
 * Compiled against SDK 1.2.0 on 16 Dec 2026. Not yet run on a device.
 * A build needs a GitHub token that can read Verkada's package (docs/setup-sdk-access.md).
 */
@SuppressLint("MissingPermission") // PassController checks Bluetooth permission before start().
private class VerkadaPassSdkAdapter(
    private val context: Context,
    private val scope: CoroutineScope,
) : PassSdk {
    private var lockStateJobs: List<Job> = emptyList()

    override val isLinked = true
    override var onLockState: ((String, PassLockState, Int?) -> Unit)? = null

    override suspend fun isConfigured(): Boolean = VerkadaPassBle.isConfigured(context)

    override suspend fun generateChallenge(): String = VerkadaPassBle.generateChallenge(context)

    override suspend fun configure(sdkToken: String, clientId: String, region: PassRegion) {
        var failure: PassException? = null
        VerkadaPassBle.configure(context = context, sdkToken = sdkToken, clientId = clientId, shard = shard(region))
            .onFailure { error ->
                failure = when (error) {
                    is ConfigureError.MissingCodeVerifier ->
                        PassException(PassErrorCode.MISSING_CODE_VERIFIER, "GenerateChallenge was not called, or its challenge was not the one exchanged.")
                    is ConfigureError.MissingOrganizationId ->
                        PassException(PassErrorCode.MISSING_ORGANIZATION_ID, "The SDK token did not resolve to an organisation.")
                    is ConfigureError.MissingUserId ->
                        PassException(PassErrorCode.MISSING_USER_ID, "The SDK token did not resolve to a user.")
                    is ConfigureError.Network -> ErrorMapping.network(error.statusCode, error.message)
                }
            }
        failure?.let { throw it }
    }

    override suspend fun fetchDoors(): PassDoorList {
        var result: PassDoorList? = null
        var failure: PassException? = null
        VerkadaPassBle.fetchDevices(context)
            .onSuccess { sections -> result = PassDoorList(doors(sections)) }
            .onFailure { error ->
                when (error) {
                    is FetchDevicesError.MissingUserId, is FetchDevicesError.MissingOrganizationId -> failure = ErrorMapping.notConfigured()
                    is FetchDevicesError.Network -> failure = ErrorMapping.network(error.statusCode, error.message)
                    is FetchDevicesError.Aggregated ->
                        result = PassDoorList(doors(error.cachedSections), "Refresh failed. These are the last known doors.")
                }
            }
        failure?.let { throw it }
        return result ?: throw PassException(PassErrorCode.UNKNOWN, "The SDK returned no result.")
    }

    override suspend fun start(notificationId: Int, notification: Notification?) {
        requireNotNull(notification)
        var failure: PassException? = null
        VerkadaPassBle.start(context = context, notificationId = notificationId, notification = notification)
            .onFailure { error ->
                failure = when (error) {
                    is StartError.MissingUserId -> ErrorMapping.notConfigured()
                }
            }
        failure?.let { throw it }
    }

    override suspend fun stop() {
        VerkadaPassBle.stop(context)
    }

    /** The SDK has no call for this. Android still lists an app's own services here. */
    @Suppress("DEPRECATION")
    override fun isRunning(): Boolean =
        context.getSystemService(ActivityManager::class.java).getRunningServices(Int.MAX_VALUE)
            .any { it.service.packageName == context.packageName && it.service.className == BLE_SERVICE }

    override suspend fun unlock(handle: Any): Int? {
        var seconds: Int? = null
        var failure: PassException? = null
        VerkadaPassBle.unlockDevice(context, handle as DoorRow)
            .onSuccess { duration -> seconds = duration }
            .onFailure { error ->
                failure = when (error) {
                    is RemoteUnlockError.UnlockInProgress -> PassException(PassErrorCode.UNLOCK_IN_PROGRESS, "An unlock is already running.")
                    is RemoteUnlockError.NoScheduledAccess -> PassException(PassErrorCode.NO_SCHEDULED_ACCESS, "No active access schedule for this door.")
                    is RemoteUnlockError.NoLocationPermission -> PassException(PassErrorCode.NO_LOCATION_PERMISSION, "Location permission is needed for this unlock.")
                    is RemoteUnlockError.NoBuildingGeofenceRegion -> PassException(PassErrorCode.NO_BUILDING_GEOFENCE_REGION, "The building has no geofence.")
                    is RemoteUnlockError.OutsideGeofenceRegion -> PassException(PassErrorCode.OUTSIDE_GEOFENCE_REGION, "The phone is outside the geofence.")
                    is RemoteUnlockError.Network -> ErrorMapping.network(error.statusCode, error.message)
                    is RemoteUnlockError.MissingUserId, is RemoteUnlockError.MissingOrganizationId -> ErrorMapping.notConfigured()
                }
            }
        failure?.let { throw it }
        return seconds
    }

    override suspend fun clearConfiguration() {
        lockStateJobs.forEach { it.cancel() }
        lockStateJobs = emptyList()
        var failure: PassException? = null
        VerkadaPassBle.clearConfiguration(context).onFailure { error ->
            failure = ErrorMapping.clearFailed(
                when (error) {
                    is ClearConfigurationError.Database -> error.message
                    is ClearConfigurationError.Keystore -> error.message
                    is ClearConfigurationError.Unknown -> null
                    is ClearConfigurationError.Aggregated -> null
                },
            )
        }
        failure?.let { throw it }
    }

    private fun doors(sections: List<DoorSection>): List<PassDoor> {
        val rows = sections.flatMap { section -> section.rows.map { section to it } }
        lockStateJobs.forEach { it.cancel() }
        lockStateJobs = rows.map { (_, row) ->
            scope.launch {
                row.lockState.drop(1).collect { state ->
                    when (state) {
                        is DoorRow.LockState.Locked -> onLockState?.invoke(row.id, PassLockState.LOCKED, null)
                        is DoorRow.LockState.Unlocking -> onLockState?.invoke(row.id, PassLockState.UNLOCKING, null)
                        is DoorRow.LockState.Unlocked -> onLockState?.invoke(row.id, PassLockState.UNLOCKED, state.duration)
                    }
                }
            }
        }
        return rows.map { (section, row) ->
            when (row) {
                is DoorRow.Door -> PassDoor(row.id, row.name, "door", section.name, row.buildingId, row.floorId, row.imageUrl, row)
                is DoorRow.Elevator -> PassDoor(row.id, row.name, "elevator", section.name, row.buildingId, row.floorIds, null, row)
            }
        }
    }

    private fun shard(region: PassRegion): Shard = when (region) {
        PassRegion.US -> Shard.US
        PassRegion.OHIO -> Shard.OHIO
        PassRegion.EU -> Shard.EU
        PassRegion.AU -> Shard.AU
        PassRegion.GOV -> Shard.GOV
    }

    private companion object {
        /** Declared in the manifest of SDK 1.2.0. Check it when the pin moves. */
        const val BLE_SERVICE = "com.verkada.android.pass.sdk.ble.BleService"
    }
}
