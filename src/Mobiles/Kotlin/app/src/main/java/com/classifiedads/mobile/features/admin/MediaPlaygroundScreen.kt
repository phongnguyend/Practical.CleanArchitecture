package com.classifiedads.mobile.features.admin

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import com.classifiedads.mobile.R
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import com.classifiedads.media.MediaActivity
import com.classifiedads.mobile.shared.ui.HomeButton
import com.classifiedads.mobile.shared.ui.ScreenHeader
import kotlinx.coroutines.delay
import org.json.JSONArray

@Composable
fun MediaPlaygroundScreen() {
    val activity = LocalActivity.current ?: return
    var state by remember { mutableStateOf("idle") }
    val strokes = remember { mutableStateListOf<List<List<Float>>>() }
    fun run(command: String) {
        state = MediaActivity.execute(activity, command)
    }

    DisposableEffect(activity) {
        onDispose {
            MediaActivity.execute(activity, "reset")
        }
    }
    LaunchedEffect(state) {
        while (state == "recording" || state == "waiting") {
            delay(400)
            run("status")
        }
    }
    ScreenHeader("Media")
    when (state) {
        "waiting" -> Text("Waiting for capture...")
        "recording" -> {
            Text("Recording locally")
            HomeButton("Stop recording") {
                run("stop")
            }
        }
        "ready" -> {
            Text("Capture ready")
            HomeButton("Preview") {
                run("preview")
            }
            HomeButton("Share") {
                run("share")
            }
        }
        "signature" -> {
            Text("Sign inside the box with your finger.")
            Canvas(Modifier.fillMaxWidth().aspectRatio(2f).border(1.dp, MaterialTheme.colorScheme.outline).background(Color.White).pointerInput(Unit) {
                fun point(x: Float, y: Float) = listOf(x / size.width, y / size.height)
                detectDragGestures(onDragStart = {
                    strokes.add(listOf(point(it.x, it.y)))
                }) { change, _ ->
                    change.consume()
                    strokes[strokes.lastIndex] = strokes.last() + listOf(point(change.position.x, change.position.y))
                }
            }) {
                for (stroke in strokes) {
                    stroke.zipWithNext { a, b ->
                        drawLine(Color(0xff162951), androidx.compose.ui.geometry.Offset(a[0]*size.width, a[1]*size.height),
                            androidx.compose.ui.geometry.Offset(b[0]*size.width, b[1]*size.height), 2.dp.toPx())
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.weight(1f)) {
                    HomeButton("Undo") {
                        strokes.removeLastOrNull()
                    }
                }
                Box(Modifier.weight(1f)) {
                    HomeButton("Clear") {
                        strokes.clear()
                    }
                }
            }
            HomeButton("Preview") {
                if (strokes.isNotEmpty()) {
                    run("signature:" + JSONArray(strokes))
                }
            }
        }
        "idle" -> {
            Text("Capture and preview on this device. Choose what to share.")
            val tools = listOf(
                Triple("Take picture", R.drawable.action_photo, "photo"),
                Triple("Record voice", R.drawable.action_voice, "voice"),
                Triple("Record video", R.drawable.action_video, "video"),
                Triple("Record screen", R.drawable.action_share_screen, "screen"),
                Triple("Scan QR", R.drawable.action_qr, "qr"),
                Triple("Draw signature", R.drawable.action_edit, "signature"),
            )
            for (pair in tools.chunked(2)) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    for ((title, icon, command) in pair) {
                        FilledTonalButton(
                            modifier = Modifier.weight(1f).heightIn(min = 100.dp),
                            shape = RoundedCornerShape(16.dp),
                            contentPadding = PaddingValues(10.dp),
                            colors = ButtonDefaults.filledTonalButtonColors(
                                containerColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.09f),
                                contentColor = MaterialTheme.colorScheme.onSurface,
                            ),
                            onClick = {
                                if (command == "signature") {
                                    strokes.clear()
                                    state = command
                                } else {
                                    run(command)
                                }
                            },
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Icon(painterResource(icon), null, Modifier.size(26.dp), tint = MaterialTheme.colorScheme.primary)
                                Text(title, textAlign = TextAlign.Center)
                            }
                        }
                    }
                }
            }
        }
        else -> Text(state.substringAfter(':'))
    }
    if (state != "idle" && state != "recording") {
        HomeButton("Back to Media") {
            run("reset")
        }
    }
}
