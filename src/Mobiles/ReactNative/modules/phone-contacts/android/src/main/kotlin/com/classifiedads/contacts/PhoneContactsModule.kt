package com.classifiedads.contacts

import android.content.Context
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class PhoneContactsModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("PhoneContacts")
        View(PhoneContactsView::class) {
            Events("onAvailabilityChange")
            AsyncFunction("refresh") { view: PhoneContactsView ->
                view.panel?.reload()
            }
            AsyncFunction("addContact") { view: PhoneContactsView ->
                view.panel?.addContact()
            }
            Prop("dark") { view: PhoneContactsView, dark: Boolean ->
                view.render(dark)
            }
        }
    }
}

class PhoneContactsView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    override val shouldUseAndroidLayout = true
    private val onAvailabilityChange by EventDispatcher()
    var panel: ContactsPanel? = null
        private set
    private var appearance: Boolean? = null

    fun render(dark: Boolean) {
        if (appearance == dark) {
            return
        }
        val activity = requireNotNull(appContext.currentActivity)
        appearance = dark
        removeAllViews()
        val contacts = ContactsPanel(activity, dark) {
            onAvailabilityChange(mapOf("writable" to (panel?.canAdd() == true)))
        }
        panel = contacts
        addView(contacts.panelView, -1, -1)
    }
}
