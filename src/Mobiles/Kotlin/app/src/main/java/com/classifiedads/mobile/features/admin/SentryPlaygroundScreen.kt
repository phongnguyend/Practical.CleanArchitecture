package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.AlertDialog
import com.classifiedads.mobile.shared.ui.ActionLabel
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.core.diagnostics.SentryReporting
import com.classifiedads.mobile.shared.ui.dangerButtonBorder
import com.classifiedads.mobile.shared.ui.dangerButtonColors

@Composable
fun SentryPlaygroundScreen() {
    var confirm by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    val available = SentryReporting.available
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ScreenHeader("Sentry")
        if (!available) {
            Text("Sentry is not enabled for this build.")
        }
        Text("Record a handled error while keeping the app open.")
        Button(modifier = Modifier.fillMaxWidth(), enabled = available, onClick = {
            status = try {
                SentryReporting.recordTest()
                "Test event recorded locally. Check Sentry for delivery."
            } catch (_: Exception) {
                "Could not record the Sentry test event."
            }
        }) {
            ActionLabel("Record non-fatal test event")
        }
        HorizontalDivider()
        Text("Test crash", style = MaterialTheme.typography.titleMedium)
        Text("This closes the app immediately. Reopen it to send the report.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        OutlinedButton(
            modifier = Modifier.fillMaxWidth(),
            enabled = available,
            colors = dangerButtonColors(),
            border = dangerButtonBorder(),
            onClick = {
                confirm = true
            },
        ) {
            ActionLabel("Trigger test crash")
        }
        if (status.isNotEmpty()) {
            Text(status)
        }
    }
    if (confirm) {
        AlertDialog(
            onDismissRequest = { confirm = false },
            title = { ActionLabel("Trigger test crash") },
            text = { Text("Crash this app now? Reopen it to send the test report.") },
            dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } },
            confirmButton = { TextButton(onClick = { SentryReporting.crashForTest() }) { Text("Confirm crash") } },
        )
    }
}
