package com.classifiedads.mobile

import android.app.Application
import com.classifiedads.mobile.core.diagnostics.CrashlyticsReporting
import com.classifiedads.mobile.core.diagnostics.SentryReporting

class MobileApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        SentryReporting.initialize(this)
        CrashlyticsReporting.initialize(this)
    }
}
