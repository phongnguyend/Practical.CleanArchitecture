package com.classifiedads.mobile.features.admin

import androidx.compose.runtime.Composable
import com.classifiedads.mobile.shared.ui.HomeButton
import com.classifiedads.mobile.shared.ui.ScreenHeader

@Composable
fun PlaygroundsScreen(onNavigate: (String) -> Unit) {
    ScreenHeader("Playgrounds")
    HomeButton("Notifications") { onNavigate("notification") }
    HomeButton("Calendar") { onNavigate("calendar") }
    HomeButton("Contacts") { onNavigate("contacts") }
    HomeButton("Crashlytics") { onNavigate("crashlytics") }
    HomeButton("Sentry") { onNavigate("sentry") }
}
