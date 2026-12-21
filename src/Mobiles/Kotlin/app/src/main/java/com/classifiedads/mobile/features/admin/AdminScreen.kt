package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import com.classifiedads.mobile.shared.ui.LocalScreenBack
import com.classifiedads.mobile.shared.ui.ScreenBack
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.rememberScrollState
import com.classifiedads.mobile.shared.ui.LocalScrollSpace
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.features.workspace.WorkspaceViewModel
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun AdminScreen(model: WorkspaceViewModel, reauthenticate: () -> Unit) {
    val scrollState = rememberScrollState()
    var page by remember { mutableStateOf("admin") }
    val (parent, backLabel) = when (page) {
        "diagnostics", "playgrounds" -> "admin" to "Back to Admin"
        "calendar", "contacts", "media", "location", "notification", "crashlytics", "sentry" -> "playgrounds" to "Back to Playgrounds"
        else -> "notification" to "Back to Notifications"
    }
    LaunchedEffect(page) {
        scrollState.scrollTo(0)
    }
    BackHandler(enabled = page != "admin") {
        page = parent
    }

    // Lazy lists handle scrolling inside a bounded view.
    val scrolling = if (page == "calendar" || page == "contacts") {
        Modifier.padding(LocalScrollSpace.current)
    } else {
        Modifier.verticalScroll(scrollState).padding(LocalScrollSpace.current)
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
                "calendar" -> CalendarPlaygroundScreen()
                "contacts" -> ContactsPlaygroundScreen()
                "media" -> MediaPlaygroundScreen()
                "location" -> LocationPlaygroundScreen()
                "diagnostics" -> DiagnosticsScreen(model, reauthenticate)
                "playgrounds" -> PlaygroundsScreen { page = it }
                "notification" -> NotificationPlaygroundsScreen { page = it }
                "crashlytics" -> CrashlyticsPlaygroundScreen()
                "sentry" -> SentryPlaygroundScreen()
                else -> NotificationPlayground(model, page)
            }
        }
    }
}
