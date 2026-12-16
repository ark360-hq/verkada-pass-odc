package com.ark360.verkadapass

import android.content.Context
import android.util.Log
import androidx.startup.Initializer
import androidx.work.Configuration
import androidx.work.DelegatingWorkerFactory
import androidx.work.WorkManager

/**
 * Registers the SDK's worker factory with WorkManager at process start (ADR-0004).
 * Without it some SDK background work silently never runs. Unproved in an ODC build (SPEC-0001-R06).
 */
class VerkadaPassWorkInitializer : Initializer<Unit> {
    override fun create(context: Context) {
        val app = context.applicationContext
        // An app that supplies its own configuration owns WorkManager. It must add the SDK's factory itself.
        if (WorkManager.isInitialized() || app is Configuration.Provider) {
            Log.w(TAG, "WorkManagerAlreadyInitialised")
            return
        }
        val factory = DelegatingWorkerFactory()
        PassSdkFactory.workerFactory(app)?.let(factory::addFactory)
        WorkManager.initialize(app, Configuration.Builder().setWorkerFactory(factory).build())
    }

    override fun dependencies(): List<Class<out Initializer<*>>> = emptyList()

    private companion object {
        const val TAG = "VerkadaPass"
    }
}
