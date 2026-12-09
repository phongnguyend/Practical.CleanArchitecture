package com.classifiedads.mobile.core.diagnostics

import android.content.Context
import com.classifiedads.mobile.BuildConfig
import com.google.firebase.FirebaseApp
import com.google.firebase.crashlytics.FirebaseCrashlytics

object CrashlyticsReporting {
    private var client: FirebaseCrashlytics? = null

    val available: Boolean get() = client != null

    fun recordTest() {
        checkNotNull(client) { "Crashlytics is not enabled for this build." }
            .recordException(IllegalStateException("Crashlytics playground test"))
    }

    fun crashForTest(): Nothing {
        check(BuildConfig.DEBUG && available) { "Test crashes require a Crashlytics-enabled debug build." }
        throw IllegalStateException("Crashlytics playground test crash")
    }

    fun initialize(context: Context) {
        if (FirebaseApp.initializeApp(context) == null) {
            return
        }
        val crashlytics = FirebaseCrashlytics.getInstance()
        crashlytics.setCrashlyticsCollectionEnabled(BuildConfig.CRASHLYTICS_ENABLED)
        if (BuildConfig.CRASHLYTICS_ENABLED) {
            crashlytics.setCustomKey("framework", "Kotlin")
            client = crashlytics
        }
    }

    // Never attach API bodies or user input.
    fun record(error: Throwable) {
        val safeError = RuntimeException(error.javaClass.simpleName)
        safeError.stackTrace = error.stackTrace
        client?.recordException(safeError)
    }
}
