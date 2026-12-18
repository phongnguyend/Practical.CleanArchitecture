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
    val parent = if (page == "playgrounds") "admin" else "playgrounds"
    LaunchedEffect(page) {
        scrollState.scrollTo(0)
    }
    BackHandler(enabled = page != "admin") { page = parent }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (page != "admin") {
            HomeButton(if (page == "playgrounds") "Back to Admin" else "Back to Playgrounds") {
                page = parent
            }
        }
        when (page) {
            "admin" -> {
                Text("Admin", style = MaterialTheme.typography.titleLarge)
                HomeButton("Playgrounds") { page = "playgrounds" }
            }
            "playgrounds" -> {
                Text("Playgrounds", style = MaterialTheme.typography.titleLarge)
                HomeButton("Web Push") { page = "webpush" }
                HomeButton("Mobile Push") { page = "mobilepush" }
                HomeButton("In-App") { page = "inapp" }
                HomeButton("Email") { page = "email" }
                HomeButton("SMS") { page = "sms" }
                HomeButton("Crashlytics") { page = "crashlytics" }
                HomeButton("Sentry") { page = "sentry" }
            }
            "crashlytics" -> CrashlyticsPlayground()
            "sentry" -> SentryPlayground()
            else -> NotificationPlaygrounds(model, page)
        }
    }
}
