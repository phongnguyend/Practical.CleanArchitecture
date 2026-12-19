package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun NotificationPlaygroundsScreen(onNavigate: (String) -> Unit) {
    ScreenHeader("Notifications")
    Text("Choose a channel to compose a message and review its history.")
    Text("Push notifications", style = MaterialTheme.typography.titleMedium)
    HomeButton("Web Push") {
        onNavigate("webpush")
    }
    HomeButton("Mobile Push") {
        onNavigate("mobilepush")
    }
    Text("Messages", style = MaterialTheme.typography.titleMedium)
    HomeButton("In-App") {
        onNavigate("inapp")
    }
    HomeButton("Email") {
        onNavigate("email")
    }
    HomeButton("SMS") {
        onNavigate("sms")
    }
}
