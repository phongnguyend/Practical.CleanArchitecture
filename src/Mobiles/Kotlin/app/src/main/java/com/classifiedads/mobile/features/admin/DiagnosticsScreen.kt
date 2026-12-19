package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import com.classifiedads.mobile.features.workspace.RefreshStatus
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlinx.coroutines.delay

@Composable
fun DiagnosticsScreen(refresh: RefreshStatus, signalRStatus: String) {
    val now by produceState(System.currentTimeMillis()) {
        while (true) {
            delay(1000)
            value = System.currentTimeMillis()
        }
    }
    ScreenHeader("Diagnostics")
    HorizontalDivider()
    Text("Notification refresh", style = MaterialTheme.typography.titleMedium)
    Text("Tap a time for UTC")
    Column {
        Text("Last refresh status", style = MaterialTheme.typography.labelLarge)
        Text(refresh.status)
    }
    RefreshTime("Last refresh started at", refresh.startedAt, now, "Not yet")
    RefreshTime("Last refresh finished at", refresh.finishedAt, now, "-")
    HorizontalDivider()
    Text("SignalR", style = MaterialTheme.typography.titleMedium)
    Column {
        Text("Connection status", style = MaterialTheme.typography.labelLarge)
        Text(signalRStatus)
    }
}

@Composable
private fun RefreshTime(label: String, at: Long?, now: Long, fallback: String) {
    var exact by remember(at) { mutableStateOf(false) }
    Column {
        Text(label, style = MaterialTheme.typography.labelLarge)
        if (at == null) {
            Text(fallback)
        } else {
            val text = if (exact) {
                SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS 'UTC'", Locale.ROOT).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }.format(Date(at))
            } else {
                val seconds = (now - at).coerceAtLeast(0) / 1000
                val (amount, unit) = when {
                    seconds < 60 -> seconds to "second"
                    seconds < 3600 -> seconds / 60 to "minute"
                    seconds < 86400 -> seconds / 3600 to "hour"
                    else -> seconds / 86400 to "day"
                }
                "$amount $unit${if (amount == 1L) "" else "s"} ago"
            }
            Text(text, Modifier.clickable { exact = !exact })
        }
    }
}
