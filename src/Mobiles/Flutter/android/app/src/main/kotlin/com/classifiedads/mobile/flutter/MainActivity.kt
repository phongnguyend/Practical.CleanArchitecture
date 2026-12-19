package com.classifiedads.mobile.flutter

import com.classifiedads.calendar.PhoneCalendar
import com.classifiedads.contacts.PhoneContacts
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMethodCodec
import java.security.KeyStore

class MainActivity : FlutterFragmentActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val messenger = flutterEngine.dartExecutor.binaryMessenger
        MethodChannel(messenger, "classifiedads/media").setMethodCallHandler { call, result ->
            result.success(com.classifiedads.media.MediaActivity.execute(this, call.arguments as String))
        }
        for (feature in listOf("calendar", "contacts")) {
            MethodChannel(messenger, "classifiedads/$feature", StandardMethodCodec.INSTANCE,
                messenger.makeBackgroundTaskQueue()).setMethodCallHandler { call, result ->
                try {
                    val request = call.arguments as String
                    val json = if (feature == "calendar") {
                        PhoneCalendar.execute(this, request)
                    } else {
                        PhoneContacts.execute(this, request)
                    }
                    result.success(json)
                } catch (_: Exception) {
                    result.error("device", "Could not complete the request", null)
                }
            }
        }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "classifiedads/push")
            .setMethodCallHandler { call, result ->
                if (call.method == "createChannel") {
                    if (android.os.Build.VERSION.SDK_INT >= 26) {
                        val manager = getSystemService(android.app.NotificationManager::class.java)
                        manager.createNotificationChannel(android.app.NotificationChannel("classifiedads_updates", "Classified Ads updates", android.app.NotificationManager.IMPORTANCE_DEFAULT))
                    }
                    result.success(null)
                } else {
                    result.notImplemented()
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "classifiedads/biometrics")
            .setMethodCallHandler { call, result ->
                if (call.method != "clear") {
                    result.notImplemented()
                } else {
                    try {
                        // flutter_secure_storage 11's dedicated namespace. Erase without
                        // initializing its biometric cipher, which may already be invalid.
                        val namespace = "classifiedads_biometric"
                        check(getSharedPreferences(namespace, MODE_PRIVATE).edit().clear().commit())
                        check(getSharedPreferences("FlutterSecureKeyStorage:$namespace", MODE_PRIVATE).edit().clear().commit())
                        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
                        store.deleteEntry("$packageName.FlutterSecureStoragePluginKey.$namespace")
                        result.success(null)
                    } catch (error: Exception) {
                        result.error("biometric_cleanup", "Unable to erase the saved biometric session.", null)
                    }
                }
            }
    }
}
