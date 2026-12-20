package com.classifiedads.mobile.features.admin

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.classifiedads.mobile.shared.ui.HomeButton
import com.classifiedads.mobile.shared.ui.ScreenHeader

@Composable
fun PlaygroundsScreen(onNavigate: (String) -> Unit) {
    ScreenHeader("Playgrounds")
    HomeButton("Notifications") {
        onNavigate("notification")
    }
    Text("Device tools", style = MaterialTheme.typography.titleMedium)
    HomeButton("Calendar") {
        onNavigate("calendar")
    }
    HomeButton("Contacts") {
        onNavigate("contacts")
    }
    HomeButton("Media") {
        onNavigate("media")
    }
    HomeButton("Location") {
        onNavigate("location")
    }
    Text("Error reporting", style = MaterialTheme.typography.titleMedium)
    HomeButton("Crashlytics") {
        onNavigate("crashlytics")
    }
    HomeButton("Sentry") {
        onNavigate("sentry")
    }
}
