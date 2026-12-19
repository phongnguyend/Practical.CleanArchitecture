package com.classifiedads.mobile.features.admin

import android.app.Activity
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.unit.dp
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.classifiedads.mobile.shared.ui.ActionLabel
import com.classifiedads.mobile.shared.ui.ScreenHeader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal fun JSONObject.rows(key: String): List<JSONObject> {
    val data = optJSONArray(key) ?: return emptyList()
    return List(data.length()) { data.getJSONObject(it) }
}

internal typealias Send = (String, JSONObject) -> Unit

@Composable
internal fun DeviceScreen(
    title: String,
    query: JSONObject,
    execute: (Activity, String) -> String,
    content: @Composable BoxScope.(JSONObject, Send) -> Unit,
) {
    val activity = checkNotNull(LocalActivity.current)
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var version by remember { mutableIntStateOf(0) }
    var error by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var result by remember(query.toString()) { mutableStateOf<JSONObject?>(null) }
    DisposableEffect(owner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                version++
            }
        }
        owner.lifecycle.addObserver(observer)
        onDispose { owner.lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(query.toString(), version) {
        result = withContext(Dispatchers.IO) {
            runCatching { JSONObject(execute(activity, query.toString())) }.getOrNull()
        }
        error = result == null
    }
    val send: Send = { action, args ->
        if (!busy) {
            busy = true
            scope.launch {
                val success = withContext(Dispatchers.IO) {
                    runCatching {
                        val json = JSONObject(args.toString()).put("action", action)
                        JSONObject(execute(activity, json.toString())).optBoolean("allowed", true)
                    }.getOrDefault(false)
                }
                busy = false
                error = !success
                if (success && action in listOf("save", "delete")) {
                    version++
                }
            }
        }
    }
    ScreenHeader(title, refresh = { version++ })
    if (error) {
        Text("Could not complete the request. Check access and refresh.", color = MaterialTheme.colorScheme.error)
    }
    val data = result
    if (data == null) {
        if (!error) {
            LinearProgressIndicator()
        }
    } else if (!data.getBoolean("allowed")) {
        DeviceCard {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("$title access", style = MaterialTheme.typography.titleLarge)
                Text("Allow access to view and manage your " + title.lowercase() + " on this phone.")
                Button({ send("allow", JSONObject()) }, Modifier.fillMaxWidth()) { ActionLabel(if (title == "Calendar") "Allow calendar access" else "Allow contacts access") }
                OutlinedButton({ send("settings", JSONObject()) }, Modifier.fillMaxWidth()) { ActionLabel("Open settings") }
            }
        }
    } else {
        Box(Modifier.fillMaxSize()) { content(data, send) }
    }
}

@Composable
internal fun DeletePrompt(label: String, cancel: () -> Unit, confirm: () -> Unit) {
    AlertDialog(onDismissRequest = cancel, title = { Text("Delete " + label + "?") },
        text = { Text("This also deletes it from your phone.") },
        dismissButton = { TextButton(cancel) { ActionLabel("Cancel") } },
        confirmButton = {
            TextButton(confirm, colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)) {
                ActionLabel("Delete")
            }
        })
}

internal val deviceDark: Boolean
    @Composable get() = MaterialTheme.colorScheme.background.luminance() < .4f

internal val deviceSurface: Color
    @Composable get() = if (deviceDark) Color(0xff1e293b) else Color.White

internal val deviceMuted: Color
    @Composable get() = if (deviceDark) Color(0xffbdc9dc) else Color(0xff586a83)

internal val deviceTint: Color
    @Composable get() = if (deviceDark) Color(0xff343459) else Color(0xffeeedff)

@Composable
internal fun DeviceCard(content: @Composable () -> Unit) {
    Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp), color = deviceSurface,
        contentColor = MaterialTheme.colorScheme.onSurface, border = BorderStroke(1.dp, Color(0x407c8ca8)),
        content = content)
}
