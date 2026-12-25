package com.classifiedads.mobile.features.admin

import com.classifiedads.mobile.shared.ui.ScreenHeader
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.features.notifications.DatedMessages
import com.classifiedads.mobile.features.notifications.notificationCardColors
import com.classifiedads.mobile.features.workspace.WorkspaceViewModel
import com.classifiedads.mobile.shared.ui.ActionLabel
import org.json.JSONObject

@Composable
fun NotificationPlayground(model: WorkspaceViewModel, channel: String) {
    val webPush = channel == "webpush"
    val inApp = channel == "inapp"
    val forSelf = inApp || channel == "mobilepush" || webPush
    val email = channel == "email"
    val path = if (channel == "mobilepush") "notifications/playground" else "notifications/playgrounds/$channel"
    var from by remember { mutableStateOf("") }
    var recipient by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf("") }
    var info by remember { mutableStateOf<JSONObject?>(null) }
    suspend fun refresh() {
        info = model.api.json(path) as JSONObject
    }
    LaunchedEffect(channel) {
        model.run { refresh() }
    }
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ScreenHeader(
            if (inApp) "In-App" else if (webPush) "Web Push" else if (forSelf) "Mobile Push" else if (email) "Email" else "SMS",
            busy = model.busy,
            refreshLabel = if (inApp) "Refresh messages" else "Refresh queue",
        ) {
            model.run { refresh() }
        }

        Text(if (inApp) "Create an unread notification in your own inbox." else if (webPush) "Queue a notification for your own subscribed browsers." else if (forSelf) "Queue a notification for your own registered devices." else "Queue a message for delivery by the existing ${if (email) "Email" else "SMS"} worker.")
        info?.takeUnless { inApp }?.let { data ->
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Provider: ${data.getString("provider")}. " + if (data.getString("provider") == "Fake") "Delivery is simulated; no message is sent." else "Queued messages may be delivered to the specified recipient.")
                    if (forSelf) {
                        Text("${if (webPush) "Browser subscriptions" else "Registered devices"}: ${data.getInt("deviceCount")}")
                    }
                }
            }
        }
        if (email) {
            OutlinedTextField(value = from, onValueChange = { from = it.take(254) }, label = { Text("From") }, enabled = !model.busy, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth())
        }
        if (!forSelf) {
            OutlinedTextField(value = recipient, onValueChange = { recipient = it.take(if (email) 254 else 16) }, label = { Text(if (email) "To" else "Phone number") }, enabled = !model.busy, keyboardOptions = KeyboardOptions(keyboardType = if (email) KeyboardType.Email else KeyboardType.Phone), modifier = Modifier.fillMaxWidth())
        }
        if (!email && !forSelf) {
            Text("International format, for example +15551234567.")
        }
        if (email || forSelf) {
            OutlinedTextField(value = subject, onValueChange = { subject = it.take(if (forSelf) 100 else 200) }, label = { Text(if (forSelf) "Title" else "Subject") }, enabled = !model.busy, modifier = Modifier.fillMaxWidth())
        }
        OutlinedTextField(value = body, onValueChange = { body = it.take(if (forSelf) 500 else if (email) 10000 else 1600) }, label = { Text("Message") }, minLines = 3, enabled = !model.busy, modifier = Modifier.fillMaxWidth())
        Text("${body.length}/${if (forSelf) 500 else if (email) 10000 else 1600} characters")
        if (forSelf && !inApp) {
            Text("Push notifications open the Notifications screen.")
        }
        Button(modifier = Modifier.fillMaxWidth(), enabled = !model.busy && info != null, onClick = {
            feedback = ""
            val pattern = Regex("""^[^\s@;]+@[^\s@;]+\.[^\s@;]+$""")
            if ((!forSelf && recipient.isBlank()) || body.isBlank() || ((email || forSelf) && subject.isBlank()) || (email && from.isBlank())) {
                feedback = if (forSelf) "Title and message are required." else "Complete all required fields."
            } else if (!forSelf && (if (email) !pattern.matches(from.trim()) || !pattern.matches(recipient.trim()) else !Regex("""^\+[1-9][0-9]{7,14}$""").matches(recipient.trim()))) {
                feedback = if (email) "Enter valid From and To email addresses." else "Enter a phone number in international format, for example +15551234567."
            } else {
                model.run {
                    model.api.json(path, "POST", if (forSelf) JSONObject().put("title", subject.trim()).put("body", body.trim()) else JSONObject().put("from", from.trim()).put("recipient", recipient.trim()).put("subject", subject.trim()).put("body", body.trim()))
                    feedback = if (inApp) "Notification created." else "Message queued successfully."
                    if (forSelf) {
                        model.refreshUnread()
                    }
                    refresh()
                }
            }
        }) {
            ActionLabel(if (inApp) "Create notification" else "Queue message")
        }
        if (feedback.isNotEmpty()) {
            Text(feedback)
        }
        androidx.compose.material3.HorizontalDivider()
        Text("Recent messages", style = MaterialTheme.typography.titleMedium)
        val items = info?.getJSONArray("items")
        if (items?.length() == 0) {
            Text(if (inApp) "No notifications yet." else "No queued messages yet.")
        }
        val messages = (0 until (items?.length() ?: 0)).map { items!!.getJSONObject(it) }
        DatedMessages(messages) { item, time ->
            val unread = inApp && item.optString("status") == "Unread"
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = if (inApp) {
                    notificationCardColors(unread)
                } else {
                    CardDefaults.cardColors()
                },
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (item.optString("title").isNotBlank()) {
                        Text(item.getString("title"), style = MaterialTheme.typography.titleMedium)
                    }
                    if (!forSelf) {
                        Text("To: ${item.getString("recipient")}")
                    }
                    Text(item.getString("body"))
                    Text(time, style = MaterialTheme.typography.bodySmall)
                    Text(if (inApp) item.getString("status") else if (forSelf) "Pending: ${item.getInt("pending")} / Completed: ${item.getInt("completed")} / Failed: ${item.getInt("failed")}" else "${item.getString("status")} / Attempts: ${item.getInt("attempts")}")
                }
            }
        }
    }
}
