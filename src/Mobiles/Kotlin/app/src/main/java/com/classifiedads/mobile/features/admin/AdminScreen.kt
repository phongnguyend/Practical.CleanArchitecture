package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import com.classifiedads.mobile.shared.ui.LocalScreenBack
import com.classifiedads.mobile.shared.ui.ScreenBack
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.classifiedads.calendar.CalendarPanel
import com.classifiedads.contacts.ContactsPanel
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.features.workspace.WorkspaceViewModel
import com.classifiedads.mobile.shared.ui.FloatingCreateButton
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun AdminScreen(model: WorkspaceViewModel, dark: Boolean) {
    val scrollState = rememberScrollState()
    var page by remember { mutableStateOf("admin") }
    val (parent, backLabel) = when (page) {
        "diagnostics", "playgrounds" -> "admin" to "Back to Admin"
        "calendar", "contacts", "notification", "crashlytics", "sentry" -> "playgrounds" to "Back to Playgrounds"
        else -> "notification" to "Back to Notifications"
    }
    LaunchedEffect(page) {
        scrollState.scrollTo(0)
    }
    BackHandler(enabled = page != "admin") {
        page = parent
    }

    // Native lists handle scrolling inside a bounded view.
    val scrolling = if (page == "calendar" || page == "contacts") {
        Modifier
    } else {
        Modifier.verticalScroll(scrollState)
    }
    Column(
        modifier = Modifier.fillMaxSize().then(scrolling).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        val back = if (page == "admin") null else ScreenBack(backLabel) { page = parent }
        CompositionLocalProvider(LocalScreenBack provides back) {
            when (page) {
                "admin" -> {
                    Text("Admin", style = MaterialTheme.typography.titleLarge)
                    HomeButton("Playgrounds") { page = "playgrounds" }
                    HomeButton("Diagnostics") { page = "diagnostics" }
                }
                "calendar" -> key(dark) {
                    val activity = checkNotNull(LocalActivity.current)
                    var writable by remember { mutableStateOf(false) }
                    val panel = remember(activity) {
                        lateinit var calendar: CalendarPanel
                        calendar = CalendarPanel(activity, dark) { writable = calendar.canAdd() }
                        calendar
                    }
                    ScreenHeader("Calendar", refresh = panel::reload)
                    Box(Modifier.weight(1f)) {
                        AndroidView(factory = { panel.panelView }, modifier = Modifier.fillMaxSize())
                        if (writable) {
                            FloatingCreateButton("Add event", onClick = panel::addEvent)
                        }
                    }
                }
                "contacts" -> key(dark) {
                    val activity = checkNotNull(LocalActivity.current)
                    var writable by remember { mutableStateOf(false) }
                    val panel = remember(activity) {
                        lateinit var contacts: ContactsPanel
                        contacts = ContactsPanel(activity, dark) { writable = contacts.canAdd() }
                        contacts
                    }
                    ScreenHeader("Contacts", refresh = panel::reload)
                    Box(Modifier.weight(1f)) {
                        AndroidView(factory = { panel.panelView }, modifier = Modifier.fillMaxSize())
                        if (writable) {
                            FloatingCreateButton("Add contact", onClick = panel::addContact)
                        }
                    }
                }
                "diagnostics" -> DiagnosticsScreen(model.refreshStatus, model.notificationStatus)
                "playgrounds" -> PlaygroundsScreen { page = it }
                "notification" -> NotificationPlaygroundsScreen { page = it }
                "crashlytics" -> CrashlyticsPlaygroundScreen()
                "sentry" -> SentryPlaygroundScreen()
                else -> NotificationPlayground(model, page)
            }
        }
    }
}
