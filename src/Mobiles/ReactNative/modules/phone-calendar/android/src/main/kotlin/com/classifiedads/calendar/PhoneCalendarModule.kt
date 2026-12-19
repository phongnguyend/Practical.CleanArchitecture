package com.classifiedads.calendar

import android.content.Context
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class PhoneCalendarModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("PhoneCalendar")
        View(PhoneCalendarView::class) {
            Events("onAvailabilityChange")
            AsyncFunction("refresh") { view: PhoneCalendarView ->
                view.panel?.reload()
            }
            AsyncFunction("addEvent") { view: PhoneCalendarView ->
                view.panel?.addEvent()
            }
            Prop("dark") { view: PhoneCalendarView, dark: Boolean ->
                view.render(dark)
            }
        }
    }
}

class PhoneCalendarView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
    override val shouldUseAndroidLayout = true
    private val onAvailabilityChange by EventDispatcher()
    var panel: CalendarPanel? = null
        private set
    private var appearance: Boolean? = null

    fun render(dark: Boolean) {
        if (appearance == dark) {
            return
        }
        val activity = requireNotNull(appContext.currentActivity)
        appearance = dark
        removeAllViews()
        val calendar = CalendarPanel(activity, dark) {
            onAvailabilityChange(mapOf("writable" to (panel?.canAdd() == true)))
        }
        panel = calendar
        addView(calendar.panelView, -1, -1)
    }
}
