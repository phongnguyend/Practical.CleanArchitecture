package com.classifiedads.media

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PhoneMediaModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("PhoneMedia")
        AsyncFunction("open") { request: String ->
            MediaActivity.execute(requireNotNull(appContext.currentActivity), request)
        }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)
    }
}
