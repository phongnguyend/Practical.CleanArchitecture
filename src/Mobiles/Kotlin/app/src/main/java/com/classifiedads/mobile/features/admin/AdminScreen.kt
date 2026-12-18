package com.classifiedads.mobile.features.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.features.workspace.WorkspaceViewModel
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun AdminScreen(model: WorkspaceViewModel, scrollState: ScrollState) {
    var page by remember { mutableStateOf("admin") }
    val (parent, backLabel) = when (page) {
        "diagnostics", "playgrounds" -> "admin" to "Back to Admin"
        "notification", "crashlytics", "sentry" -> "playgrounds" to "Back to Playgrounds"
        else -> "notification" to "Back to Notifications"
    }
    LaunchedEffect(page) {
        scrollState.scrollTo(0)
    }
    BackHandler(enabled = page != "admin") {
        page = parent
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (page != "admin") {
            HomeButton(backLabel) {
                page = parent
            }
        }
        when (page) {
            "admin" -> {
                Text("Admin", style = MaterialTheme.typography.titleLarge)
                HomeButton("Playgrounds") { page = "playgrounds" }
                HomeButton("Diagnostics") { page = "diagnostics" }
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
