package com.classifiedads.contacts

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PhoneContactsModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("PhoneContacts")
        AsyncFunction("execute") { request: String ->
            PhoneContacts.execute(requireNotNull(appContext.currentActivity), request)
        }
    }
}
