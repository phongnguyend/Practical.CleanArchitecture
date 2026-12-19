package com.classifiedads.mobile.features.admin

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import java.io.File
import java.util.Locale
import kotlin.math.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Cache
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

private object MapImages {
    private var client: OkHttpClient? = null

    @Synchronized
    fun client(directory: File): OkHttpClient {
        return client ?: OkHttpClient.Builder()
            .cache(Cache(File(directory, "location-tiles"), 16L * 1024 * 1024))
            .build().also { client = it }
    }
}

@Composable
private fun MapImage(url: String, modifier: Modifier, failed: () -> Unit) {
    val directory = LocalContext.current.cacheDir
    var bitmap by remember(url) { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(url) {
        val image = withContext(Dispatchers.IO) {
            runCatching {
                val request = Request.Builder().url(url).header("User-Agent", "ClassifiedAds-Kotlin/1.0").build()
                MapImages.client(directory).newCall(request).execute().use { response ->
                    if (response.isSuccessful) {
                        BitmapFactory.decodeStream(response.body.byteStream())?.asImageBitmap()
                    } else {
                        null
                    }
                }
            }.getOrNull()
        }
        if (image == null) {
            failed()
        }
        bitmap = image
    }
    bitmap?.let {
        Image(it, null, modifier, contentScale = ContentScale.FillBounds)
    }
}

@Composable
fun LocationMap(point: String) {
    val context = LocalContext.current
    val providers = remember {
        val config = JSONObject(context.assets.open("map-providers.json").bufferedReader().use { it.readText() })
        mapOf("OpenStreetMap" to null, "Google Maps" to config.optString("googleMapsUrl").toHttpUrlOrNull(),
            "Azure Maps" to config.optString("azureMapsUrl").toHttpUrlOrNull())
            .filter { (name, url) -> name == "OpenStreetMap" || url?.isHttps == true }
    }
    var provider by remember { mutableStateOf("OpenStreetMap") }
    var full by remember { mutableStateOf(false) }
    var attempt by remember { mutableIntStateOf(0) }
    var expanded by remember { mutableStateOf(false) }
    val (latitude, longitude) = point.split(",").map { it.toDouble() }
    val originX = (longitude + 180) / 360
    val originY = (1 - asinh(tan(Math.toRadians(latitude.coerceIn(-85.051128, 85.051128)))) / PI) / 2
    var x by remember(point) { mutableStateOf(originX) }
    var y by remember(point) { mutableStateOf(originY) }
    var zoom by remember { mutableIntStateOf(15) }
    var error by remember(provider, x, y, zoom) { mutableStateOf(false) }
    val count = 1 shl zoom
    val lat = String.format(Locale.US, "%.6f", Math.toDegrees(atan(sinh(PI * (1 - 2 * y)))))
    val lon = String.format(Locale.US, "%.6f", x * 360 - 180)
    val panel: @Composable ColumnScope.() -> Unit = {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Box {
                OutlinedButton(onClick = { expanded = true }, enabled = providers.size > 1) {
                    Text(if (providers.size > 1) "$provider  \u25be" else provider)
                }
                DropdownMenu(expanded, onDismissRequest = { expanded = false }) {
                    providers.keys.forEach { name ->
                        DropdownMenuItem(text = { Text(name) }, onClick = {
                            provider = name
                            expanded = false
                        })
                    }
                }
            }
            TextButton(onClick = { full = !full }) {
                Text(if (full) "Restore map" else "Maximize map")
            }
        }
        val bounds = if (full) Modifier.weight(1f).fillMaxWidth() else Modifier.widthIn(max = 480.dp).fillMaxWidth().height(256.dp)
        var drag by remember { mutableStateOf(Offset.Zero) }
        var scale by remember { mutableFloatStateOf(1f) }
        BoxWithConstraints(bounds.clipToBounds().background(Color(0xffe5eaf0))
            .semantics { contentDescription = "Location map" }
            .pointerInput(count) {
            awaitEachGesture {
                awaitFirstDown(requireUnconsumed = false)
                var moved = false
                var focal = Offset.Zero
                do {
                    val event = awaitPointerEvent()
                    val pan = event.calculatePan()
                    val factor = event.calculateZoom()
                    if (pan != Offset.Zero || factor != 1f) {
                        val center = event.calculateCentroid(useCurrent = false)
                        focal = center - Offset(size.width / 2f, size.height / 2f)
                        drag = drag + pan
                        scale = (scale * factor).coerceIn(0.25f, 4f)
                        moved = moved || drag.getDistance() > viewConfiguration.touchSlop || abs(scale - 1f) > 0.08f
                    }
                    event.changes.forEach { it.consume() }
                } while (event.changes.any { it.pressed })
                if (moved) {
                    val next = (zoom + log2(scale).roundToInt()).coerceIn(3, 19)
                    val shift = (1f - 2f.pow(zoom - next))
                    val pixels = density.toDouble() * 256 * count
                    x = (x + (focal.x * shift - drag.x) / pixels + 1) % 1
                    y = (y + (focal.y * shift - drag.y) / pixels).coerceIn(0.0, 1.0)
                    zoom = next
                }
                drag = Offset.Zero
                scale = 1f
            }
        }) {
            val width = maxWidth.value.roundToInt()
            val height = maxHeight.value.roundToInt()
            key(attempt) {
                Box(Modifier.fillMaxSize().graphicsLayer {
                    translationX = drag.x
                    translationY = drag.y
                    scaleX = scale
                    scaleY = scale
                }) {
                    val url = providers[provider]?.newBuilder()
                    if (url == null) {
                        val left = (x * count * 256 - width / 2).roundToInt()
                        val top = (y * count * 256 - height / 2).roundToInt()
                        for (i in Math.floorDiv(left, 256)..Math.floorDiv(left + width - 1, 256)) {
                            for (j in max(0, Math.floorDiv(top, 256))..min(count - 1, Math.floorDiv(top + height - 1, 256))) {
                                val tile = "https://tile.openstreetmap.org/$zoom/" + (i + count) % count + "/$j.png"
                                MapImage(tile, Modifier.absoluteOffset((i * 256 - left).dp, (j * 256 - top).dp).requiredSize(256.dp)) {
                                    error = true
                                }
                            }
                        }
                    } else {
                        if (provider == "Google Maps") {
                            val levels = ceil(log2(max(width, height) / 640.0)).toInt().coerceIn(0, zoom)
                            val size = (width shr levels).toString() + "x" + (height shr levels)
                            url.addQueryParameter("center", "$lat,$lon").addQueryParameter("zoom", (zoom - levels).toString())
                                .addQueryParameter("size", size).addQueryParameter("scale", "2")
                        } else {
                            url.addQueryParameter("center", "$lon,$lat").addQueryParameter("zoom", (zoom - 1).toString())
                                .addQueryParameter("width", "$width").addQueryParameter("height", "$height")
                                .addQueryParameter("api-version", "2024-04-01").addQueryParameter("tilesetId", "microsoft.base.road")
                        }
                        MapImage(url.build().toString(), Modifier.fillMaxSize()) {
                            error = true
                        }
                    }
                    val delta = originX - x
                    val dx = (delta - round(delta)) * 256 * count
                    val dy = (originY - y) * 256 * count
                    if (abs(dx) < width / 2 + 10 && abs(dy) < height / 2 + 10) {
                        Box(Modifier.align(Alignment.Center).absoluteOffset(dx.dp, dy.dp).size(18.dp).background(Color(0xff245be0), CircleShape).border(3.dp, Color.White, CircleShape))
                    }
                }
            }
        }
        if (error) {
            Text("Map unavailable. Check your connection.", color = MaterialTheme.colorScheme.error)
            TextButton(onClick = {
                error = false
                attempt++
            }) {
                Text("Retry map")
            }
        }
        if (provider == "OpenStreetMap") {
            Text("\u00a9 OpenStreetMap contributors - openstreetmap.org/copyright", style = MaterialTheme.typography.labelSmall)
        }
        Text("Center: $lat, $lon")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Zoom $zoom")
            OutlinedButton(modifier = Modifier.semantics { contentDescription = "Zoom out" }, onClick = { zoom-- }, enabled = zoom > 3) {
                Text("\u2212")
            }
            OutlinedButton(onClick = {
                zoom = 15
                x = originX
                y = originY
            }) {
                Text("Recenter")
            }
            OutlinedButton(modifier = Modifier.semantics { contentDescription = "Zoom in" }, onClick = { zoom++ }, enabled = zoom < 19) {
                Text("+")
            }
        }
    }
    if (full) {
        Dialog(onDismissRequest = { full = false }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
            Surface(Modifier.fillMaxSize()) {
                Column(Modifier.safeDrawingPadding().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp), content = panel)
            }
        }
    } else {
        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp), content = panel)
    }
}
