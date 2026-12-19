package com.classifiedads.mobile.features.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.classifiedads.contacts.PhoneContacts
import com.classifiedads.mobile.R
import com.classifiedads.mobile.shared.ui.ActionLabel
import com.classifiedads.mobile.shared.ui.FloatingCreateButton
import org.json.JSONObject

private fun JSONObject.values(key: String): List<String> {
    val array = getJSONArray(key)
    return List(array.length()) { array.getString(it) }
}

@Composable
fun ContactsPlaygroundScreen() {
    var search by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("All") }
    DeviceScreen("Contacts", JSONObject().put("action", "load"), PhoneContacts::execute) { data, send ->
        var selected by remember(data) { mutableStateOf<JSONObject?>(null) }
        val matches = remember(data, search, filter) {
            val text = search.trim()
            val digits = text.filter(Char::isDigit)
            data.rows("items").filter { person ->
                val phones = person.values("phones")
                val emails = person.values("emails")
                val fields = phones + emails + person.optString("name") + person.optString("company")
                (filter != "Phone" || phones.isNotEmpty()) && (filter != "Email" || emails.isNotEmpty()) &&
                    (fields.any { it.contains(text, true) } ||
                        digits.isNotEmpty() && text.all { it.isDigit() || it in "+ ().-" } && phones.any { it.filter(Char::isDigit).contains(digits) })
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedTextField(search, { search = it }, Modifier.fillMaxWidth(), singleLine = true,
                placeholder = { Text("Search name, phone or email", color = deviceMuted) },
                shape = RoundedCornerShape(12.dp), colors = OutlinedTextFieldDefaults.colors(
                    unfocusedContainerColor = deviceSurface, focusedContainerColor = deviceSurface,
                    unfocusedBorderColor = Color(0x607c8ca8)))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for ((label, icon) in listOf("All" to R.drawable.action_users,
                    "Phone" to R.drawable.action_phone, "Email" to R.drawable.action_mail)) {
                    val active = filter == label
                    Button({ filter = label }, Modifier.weight(1f).height(44.dp), shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (active) Color(0xff4f46e5) else deviceSurface,
                            contentColor = if (active) Color.White else MaterialTheme.colorScheme.onSurface),
                        border = BorderStroke(1.dp, Color(0x407c8ca8)), contentPadding = PaddingValues(0.dp)) {
                        Icon(painterResource(icon), null, Modifier.size(17.dp))
                        Spacer(Modifier.width(7.dp))
                        Text(label, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            val summary = when {
                data.getJSONArray("items").length() == 0 -> "No contacts yet."
                matches.isEmpty() -> "No matching contacts. Try a different search or filter."
                matches.size == 1 -> "1 contact"
                else -> matches.size.toString() + " contacts"
            }
            Text(summary, color = deviceMuted, fontSize = 14.sp)
            LazyColumn(contentPadding = PaddingValues(bottom = 88.dp)) {
                items(matches, key = { it.getString("id") }) { person ->
                    ListItem(
                        colors = ListItemDefaults.colors(containerColor = deviceSurface),
                        headlineContent = { Text(person.getString("name"), fontWeight = FontWeight.SemiBold) },
                        supportingContent = {
                            Text((person.values("phones") + person.values("emails")).firstOrNull()
                                ?: person.optString("company"), color = deviceMuted)
                        },
                        leadingContent = {
                            Box(Modifier.size(44.dp).background(deviceTint, CircleShape), contentAlignment = Alignment.Center) {
                                Text(person.getString("name").take(1).uppercase(), fontWeight = FontWeight.Bold,
                                    color = if (deviceDark) Color(0xffb6b5ff) else Color(0xff4338ca))
                            }
                        },
                        trailingContent = { Text("\u203a", color = deviceMuted, fontSize = 24.sp) },
                        modifier = Modifier.clickable { selected = person },
                    )
                    HorizontalDivider(color = Color(0x407c8ca8))
                }
            }
        }
        FloatingCreateButton("Add contact", onClick = { send("create", JSONObject()) })
        selected?.let { person ->
            var deleting by remember { mutableStateOf(false) }
            val close = { selected = null }
            if (deleting) {
                DeletePrompt(person.getString("name"), { deleting = false }) {
                    close()
                    send("delete", person)
                }
            } else {
                AlertDialog(onDismissRequest = close, title = { Text(person.getString("name")) },
                    text = {
                        Column(Modifier.verticalScroll(rememberScrollState())) {
                            Text(person.optString("company"))
                            for (number in person.values("phones")) {
                                Text(number)
                                Row {
                                    TextButton({ send("call", JSONObject().put("value", number)) }) { ActionLabel("Call") }
                                    TextButton({ send("message", JSONObject().put("value", number)) }) { ActionLabel("Message") }
                                }
                            }
                            for (email in person.values("emails")) {
                                TextButton({ send("email", JSONObject().put("value", email)) }) {
                                    Icon(painterResource(R.drawable.action_mail), null, Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text(email)
                                }
                            }
                            TextButton({ send("view", person) }) { ActionLabel("Open in Contacts") }
                            TextButton({ deleting = true }, colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)) {
                                ActionLabel("Delete")
                            }
                        }
                    },
                    dismissButton = { TextButton(close) { ActionLabel("Close") } },
                    confirmButton = { Button({ send("edit", person) }) { ActionLabel("Edit") } })
            }
        }
    }
}
