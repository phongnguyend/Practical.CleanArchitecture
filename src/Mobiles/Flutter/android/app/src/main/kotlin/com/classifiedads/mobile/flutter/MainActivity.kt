package com.classifiedads.mobile.flutter

import android.content.Context
import com.classifiedads.calendar.CalendarPanel
import com.classifiedads.contacts.ContactsPanel
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory
import java.security.KeyStore

class MainActivity : FlutterFragmentActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        flutterEngine.platformViewsController.registry.registerViewFactory(
            "classifiedads/calendar",
            object : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
                override fun create(context: Context, id: Int, args: Any?): PlatformView {
                    val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "classifiedads/calendar/$id")
                    lateinit var panel: CalendarPanel
                    panel = CalendarPanel(this@MainActivity, args == true) {
                        channel.invokeMethod("availability", panel.canAdd())
                    }
                    channel.setMethodCallHandler { call, result ->
                        when (call.method) {
                            "refresh" -> panel.reload()
                            "add" -> panel.addEvent()
                            "canAdd" -> result.success(panel.canAdd())
                            else -> result.notImplemented()
                        }
                        if (call.method == "refresh" || call.method == "add") {
                            result.success(null)
                        }
                    }
                    return object : PlatformView {
                        override fun getView() = panel.panelView
                        override fun dispose() {
                            channel.setMethodCallHandler(null)
                        }
                    }
                }
            },
        )
        flutterEngine.platformViewsController.registry.registerViewFactory(
            "classifiedads/contacts",
            object : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
                override fun create(context: Context, id: Int, args: Any?): PlatformView {
                    val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "classifiedads/contacts/$id")
                    lateinit var panel: ContactsPanel
                    panel = ContactsPanel(this@MainActivity, args == true) {
                        channel.invokeMethod("availability", panel.canAdd())
                    }
                    channel.setMethodCallHandler { call, result ->
                        when (call.method) {
                            "refresh" -> panel.reload()
                            "add" -> panel.addContact()
                            "canAdd" -> result.success(panel.canAdd())
                            else -> result.notImplemented()
                        }
                        if (call.method == "refresh" || call.method == "add") {
                            result.success(null)
                        }
                    }
                    return object : PlatformView {
                        override fun getView() = panel.panelView
                        override fun dispose() {
                            channel.setMethodCallHandler(null)
                        }
                    }
                }
            },
        )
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
