package com.classifiedads.mobile.features.admin

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.Uri
import android.os.CancellationSignal
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import com.classifiedads.mobile.shared.ui.HomeButton
import com.classifiedads.mobile.shared.ui.ScreenHeader
import java.util.Locale
import kotlinx.coroutines.delay

@Composable
fun LocationPlaygroundScreen() {
    val context = LocalContext.current
    var point by remember { mutableStateOf<String?>(null) }
    var status by remember { mutableStateOf("") }
    var pending by remember { mutableStateOf<CancellationSignal?>(null) }
    val permissions = arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION)

    @SuppressLint("MissingPermission")
    fun locate() {
        val manager = context.getSystemService(LocationManager::class.java)
        val precise = context.checkSelfPermission(permissions[1]) == PackageManager.PERMISSION_GRANTED
        val providers = listOf("fused", LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
            .filter { manager.isProviderEnabled(it) && (precise || it != LocationManager.GPS_PROVIDER) }
        if (providers.isEmpty()) {
            status = "Enable location services and try again."
            return
        }
        val signal = CancellationSignal()
        pending = signal
        status = "Finding your location..."
        try {
            LocationManagerCompat.getCurrentLocation(manager, providers.first(), signal,
                ContextCompat.getMainExecutor(context)) { location ->
                if (pending === signal) {
                    pending = null
                    if (location == null) {
                        status = "Location unavailable. Try again."
                    } else {
                        point = String.format(Locale.US, "%.6f,%.6f", location.latitude, location.longitude)
                        status = "Accuracy: " + location.accuracy.toInt() + " m"
                    }
                }
            }
        } catch (_: SecurityException) {
            pending = null
            status = "Allow location access in Settings and try again."
        }
    }

    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        if (result.values.any { it }) {
            locate()
        } else {
            status = "Allow location access in Settings and try again."
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            pending?.cancel()
            pending = null
        }
    }
    LaunchedEffect(pending) {
        if (pending != null) {
            delay(20000)
            pending?.cancel()
            pending = null
            status = "Location timed out. Try again."
        }
    }

    ScreenHeader("Location")
    val findLocation: () -> Unit = {
        point = null
        if (permissions.any { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) {
            locate()
        } else {
            permission.launch(permissions)
        }
    }
    if (point == null && pending == null) {
        Text("Show your current position on the map. Location is checked only when you request it.")
        HomeButton("Find my location") {
            findLocation()
        }
    }
    if (status.isNotEmpty()) {
        Text(status)
    }
    point?.let { coordinates ->
        val (latitude, longitude) = coordinates.split(',')
        Text("Latitude     $latitude\nLongitude  $longitude")
        LocationMap(coordinates, findLocation) {
            val map = Intent(Intent.ACTION_VIEW, Uri.parse("geo:$coordinates?q=$coordinates"))
            val fallback = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/search/?api=1&query=$coordinates"))
            runCatching {
                context.startActivity(map)
            }.recoverCatching {
                context.startActivity(fallback)
            }.onFailure {
                status = "No map app or browser available."
            }
        }
        Text("Drag to pan or pinch to zoom. The marker stays at your location.")
    }
}
