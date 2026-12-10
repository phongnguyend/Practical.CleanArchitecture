package com.classifiedads.mobile.core.diagnostics

import java.util.concurrent.CancellationException

object ErrorReporting {
    // Call only for unexpected failures that the app handles itself. Cancellations are expected.
    fun record(error: Throwable) {
        if (error is CancellationException) {
            return
        }
        SentryReporting.record(error)
        CrashlyticsReporting.record(error)
    }
}
