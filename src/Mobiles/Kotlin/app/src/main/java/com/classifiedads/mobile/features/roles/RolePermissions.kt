package com.classifiedads.mobile.features.roles

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role as AccessibilityRole
import androidx.compose.ui.unit.dp
import com.classifiedads.mobile.core.network.Api
import com.classifiedads.mobile.shared.ui.ActionLabel
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

private data class PermissionGroup(val name: String, val items: Map<String, String>)

@Composable
fun RolePermissions(api: Api, roleId: String) {
    val scope = rememberCoroutineScope()
    var groups by remember { mutableStateOf(emptyList<PermissionGroup>()) }
    var original by remember { mutableStateOf(emptySet<String>()) }
    var selected by remember { mutableStateOf(emptySet<String>()) }
    var query by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }

    fun request(save: Boolean) {
        if (busy) {
            return
        }
        busy = true
        message = ""
        scope.launch {
            val path = "roles/$roleId/permissions"
            try {
                if (save) {
                    val body = JSONObject()
                        .put("permissions", JSONArray(selected))
                        .put("expectedPermissions", JSONArray(original))
                    api.json(path, "PUT", body)
                    original = selected
                    message = "Permissions saved."
                } else {
                    val data = api.json(path) as JSONObject
                    val catalog = data.getJSONArray("groups")
                    groups = List(catalog.length()) { index ->
                        val group = catalog.getJSONObject(index)
                        val items = group.getJSONArray("permissions")
                        PermissionGroup(group.getString("name"), (0 until items.length()).associate {
                            val item = items.getJSONObject(it)
                            item.getString("key") to item.getString("label")
                        })
                    }
                    val grants = data.getJSONArray("permissions")
                    original = (0 until grants.length()).map { grants.getString(it) }.toSet()
                    selected = original
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                message = "Check your access and reload permissions before trying again."
            } finally {
                busy = false
            }
        }
    }

    fun toggle(keys: Set<String>) {
        selected = if (selected.containsAll(keys)) {
            selected - keys
        } else {
            selected + keys
        }
        message = ""
    }

    val dirty = selected != original
    val search = query.trim()
    val matches = groups.mapNotNull { group ->
        val visible = group.items.filterValues { label ->
            "${group.name} $label".contains(search, ignoreCase = true)
        }
        if (visible.isEmpty()) {
            null
        } else {
            group to visible
        }
    }
    HorizontalDivider()
    Text("Permissions", style = MaterialTheme.typography.titleMedium)
    OutlinedButton(onClick = { request(false) }, enabled = !busy && !dirty, modifier = Modifier.fillMaxWidth()) {
        if (groups.isEmpty()) {
            ActionLabel("Manage permissions")
        } else {
            ActionLabel("Reload permissions")
        }
    }
    if (groups.isNotEmpty()) {
        OutlinedTextField(
            value = query,
            onValueChange = { query = it },
            label = { Text("Filter permissions") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        if (matches.isEmpty()) {
            Text("No matching permissions.")
        }
    }
    for ((group, visible) in matches) {
        HorizontalDivider()
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(group.name, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
            Text("${group.items.keys.count { it in selected }} / ${group.items.size}", color = MaterialTheme.colorScheme.primary)
        }
        Column {
            val selectLabel = if (visible.size == group.items.size) {
                "Select all"
            } else {
                "Select matches"
            }
            PermissionOption(selectLabel, selected.containsAll(visible.keys), !busy) {
                toggle(visible.keys)
            }
            for ((key, label) in visible) {
                PermissionOption(label, key in selected, !busy) {
                    toggle(setOf(key))
                }
            }
        }
    }
    if (groups.isNotEmpty()) {
        Text("${selected.size} selected")
        if (dirty) {
            OutlinedButton(
                onClick = {
                    selected = original
                    message = ""
                },
                enabled = !busy,
                modifier = Modifier.fillMaxWidth()
            ) {
                ActionLabel("Discard changes")
            }
        }
        Button(onClick = { request(true) }, enabled = !busy && dirty, modifier = Modifier.fillMaxWidth()) {
            ActionLabel("Save permissions")
        }
    }
    if (busy) {
        LinearProgressIndicator(Modifier.fillMaxWidth())
    }
    if (message.isNotEmpty()) {
        Text(message)
    }
}

@Composable
private fun PermissionOption(label: String, checked: Boolean, enabled: Boolean, toggle: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp)
            .toggleable(checked, enabled, AccessibilityRole.Checkbox) { toggle() },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Checkbox(checked, onCheckedChange = null, enabled = enabled)
        Text(label)
    }
}
