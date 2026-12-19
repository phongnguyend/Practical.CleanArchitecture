package com.classifiedads.calendar

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PhoneCalendarModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("PhoneCalendar")
        AsyncFunction("execute") { request: String ->
            PhoneCalendar.execute(requireNotNull(appContext.currentActivity), request)
        }
    }
}
