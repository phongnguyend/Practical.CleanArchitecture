package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.classifiedads.mobile.shared.ui.HomeButton

@Composable
fun NotificationPlaygroundsScreen(onNavigate: (String) -> Unit) {
    ScreenHeader("Notifications")
    HomeButton("Web Push") { onNavigate("webpush") }
    HomeButton("Mobile Push") { onNavigate("mobilepush") }
    HomeButton("In-App") { onNavigate("inapp") }
    HomeButton("Email") { onNavigate("email") }
    HomeButton("SMS") { onNavigate("sms") }
}
