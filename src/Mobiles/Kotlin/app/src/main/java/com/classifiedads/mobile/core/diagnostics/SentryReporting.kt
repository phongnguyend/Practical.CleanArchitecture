package com.classifiedads.mobile.core.diagnostics

import android.content.Context
import com.classifiedads.mobile.BuildConfig
import io.sentry.Sentry
import io.sentry.android.core.SentryAndroid

class SentryPlaygroundTestException : RuntimeException("Sentry playground test")

class SentryPlaygroundTestCrashException : RuntimeException("Sentry playground test crash")

object SentryReporting {
    val available: Boolean get() = Sentry.isEnabled()

    fun initialize(context: Context) {
        if (!BuildConfig.SENTRY_ENABLED || BuildConfig.SENTRY_DSN.isBlank() || BuildConfig.DEBUG) {
            return
        }
        SentryAndroid.init(context) { options ->
            options.dsn = BuildConfig.SENTRY_DSN
            options.environment = BuildConfig.SENTRY_ENVIRONMENT.ifBlank { "development" }
            if (BuildConfig.SENTRY_RELEASE.isNotBlank()) {
                options.release = BuildConfig.SENTRY_RELEASE
            }
            options.isSendDefaultPii = false
            options.maxBreadcrumbs = 0
            options.tracesSampleRate = 0.0
            options.setBeforeSend { event, _ ->
                event.user = null
                event.request = null
                event.message = null
                event.breadcrumbs?.clear()
                event.extras?.clear()
                event.exceptions?.forEach { exception ->
                    exception.value = exception.type ?: "Unexpected error"
                }
                event
            }
        }
    }

    fun record(error: Throwable) {
        if (Sentry.isEnabled()) {
            Sentry.captureException(error)
        }
    }

    fun recordTest() {
        check(Sentry.isEnabled()) { "Sentry is not enabled for this build." }
        Sentry.captureException(SentryPlaygroundTestException())
    }

    fun crashForTest(): Nothing {
        check(Sentry.isEnabled()) { "Sentry is not enabled for this build." }
        throw SentryPlaygroundTestCrashException()
    }
}
