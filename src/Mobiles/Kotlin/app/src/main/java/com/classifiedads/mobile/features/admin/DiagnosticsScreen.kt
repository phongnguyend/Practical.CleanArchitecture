package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import com.classifiedads.mobile.features.workspace.WorkspaceViewModel
import androidx.compose.material3.Button
import com.classifiedads.mobile.shared.ui.ActionLabel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlinx.coroutines.delay

@Composable
fun DiagnosticsScreen(model: WorkspaceViewModel, reauthenticate: () -> Unit) {
    val refresh = model.refreshStatus
    val now by produceState(System.currentTimeMillis()) {
        while (true) {
            delay(1000)
            value = System.currentTimeMillis()
        }
    }
    ScreenHeader("Diagnostics")
    HorizontalDivider()
    Text("Notification refresh", style = MaterialTheme.typography.titleMedium)
    DiagnosticRow("Last refresh status", refresh.status)
    RefreshTime("Last refresh started", refresh.startedAt, now, "Not yet")
    RefreshTime("Last refresh finished", refresh.finishedAt, now, "-")
    Text("Tap a time for UTC", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    HorizontalDivider()
    Text("SignalR", style = MaterialTheme.typography.titleMedium)
    DiagnosticRow("Connection status", model.notificationStatus)
    HorizontalDivider()
    Text("Authentication", style = MaterialTheme.typography.titleMedium)
    val session = model.session
    RefreshTime("Access token issued", session.tokenTime(false, "iat"), now, "Unknown")
    RefreshTime("Access token expires", session.tokenTime(false, "exp"), now, "Unknown")
    val hasRefreshToken = session.hasRefreshToken
    DiagnosticRow("Refresh token status", if (hasRefreshToken) "Available" else "Not issued")
    if (hasRefreshToken) {
        RefreshTime("Refresh token issued", session.tokenTime(true, "iat"), now, "Unknown")
        RefreshTime("Refresh token expires", session.tokenTime(true, "exp"), now, "Unknown")
    }
    Button(onClick = reauthenticate, enabled = !model.busy, modifier = Modifier.fillMaxWidth()) {
        ActionLabel("Reauthenticate")
    }
}

@Composable
private fun DiagnosticRow(label: String, status: String) {
    val (background, foreground) = when (status) {
        "Connected", "Refreshed", "Available" -> Color(0xFFDCFCE7) to Color(0xFF166534)
        "Failed", "Disconnected" -> Color(0xFFFFE4E6) to Color(0xFF9F1239)
        else -> Color(0xFFFEF3C7) to Color(0xFF92400E)
    }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
        Text(status, Modifier.background(background, CircleShape).padding(horizontal = 12.dp, vertical = 5.dp),
            color = foreground, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
private fun RefreshTime(label: String, at: Long?, now: Long, fallback: String) {
    var exact by remember(at) { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().clickable(enabled = at != null) {
        exact = !exact
    }.padding(vertical = 4.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (at == null) {
            Text(fallback)
        } else {
            val text = if (exact) {
                SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS 'UTC'", Locale.ROOT).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }.format(Date(at))
            } else {
                val seconds = kotlin.math.abs(now - at) / 1000
                val (amount, unit) = when {
                    seconds < 60 -> seconds to "second"
                    seconds < 3600 -> seconds / 60 to "minute"
                    seconds < 86400 -> seconds / 3600 to "hour"
                    else -> seconds / 86400 to "day"
                }
                val duration = "$amount $unit${if (amount == 1L) "" else "s"}"
                if (at > now && seconds > 0) {
                    "in $duration"
                } else {
                    "$duration ago"
                }
            }
            Text(text, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.titleSmall)
        }
    }
}
