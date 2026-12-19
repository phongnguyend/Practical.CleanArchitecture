package com.classifiedads.mobile.features.admin

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun PlaygroundsScreen(onNavigate: (String) -> Unit) {
    Text("Playgrounds", style = MaterialTheme.typography.titleLarge)
    HomeButton("Notifications") { onNavigate("notification") }
    HomeButton("Crashlytics") { onNavigate("crashlytics") }
    HomeButton("Sentry") { onNavigate("sentry") }
}
