package com.ark360.verkadapass

import android.app.Notification
import android.content.Context
import androidx.work.WorkerFactory
import kotlinx.coroutines.CoroutineScope

/** Compiled in with verkadaPassStub=true (SPEC-0007-R05). It unlocks nothing and says so. */
object PassSdkFactory {
    fun create(@Suppress("UNUSED_PARAMETER") context: Context, @Suppress("UNUSED_PARAMETER") scope: CoroutineScope): PassSdk = UnavailablePassSdk()
    fun workerFactory(@Suppress("UNUSED_PARAMETER") context: Context): WorkerFactory? = null
}

class UnavailablePassSdk : PassSdk {
    override val isLinked = false
    override var onLockState: ((String, PassLockState, Int?) -> Unit)? = null

    private fun unavailable(): Nothing =
        throw PassException(PassErrorCode.SDK_UNAVAILABLE, "The Verkada Pass SDK is not linked into this build.")

    override suspend fun isConfigured() = false
    override suspend fun generateChallenge(): String = unavailable()
    override suspend fun configure(sdkToken: String, clientId: String, region: PassRegion): Unit = unavailable()
    override suspend fun fetchDoors(): PassDoorList = unavailable()
    override suspend fun start(notificationId: Int, notification: Notification?): Unit = unavailable()
    override suspend fun stop(): Unit = unavailable()
    override fun isRunning() = false
    override suspend fun unlock(handle: Any): Int? = unavailable()
    override suspend fun clearConfiguration(): Unit = unavailable()
}
