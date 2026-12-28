package com.classifiedads.mobile.features.workspace

import android.app.Application
import android.content.Context
import android.os.Build
import com.classifiedads.mobile.core.notifications.PushNotifications
import com.classifiedads.mobile.core.notifications.PushEvents
import androidx.compose.runtime.*
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.classifiedads.mobile.BuildConfig
import com.classifiedads.mobile.core.auth.Session
import com.classifiedads.mobile.core.network.Api
import com.microsoft.signalr.*
import io.reactivex.rxjava3.core.Single
import io.reactivex.rxjava3.core.Completable
import io.reactivex.rxjava3.schedulers.Schedulers
import kotlinx.coroutines.*
import kotlinx.coroutines.rx3.await
import org.json.JSONObject
import java.util.UUID

private const val UNREAD_COUNT_INTERVAL_MS = 30_000L

data class RefreshStatus(
    val status: String = "Waiting",
    val startedAt: Long? = null,
    val finishedAt: Long? = null,
)

class WorkspaceViewModel(application: Application) : AndroidViewModel(application) {
    var changingSession = false
    var sessionExpired by mutableStateOf(false)
    val session: Session = Session(application).apply {
        onExpired = {
            viewModelScope.launch {
                if (this@WorkspaceViewModel.signedIn && !changingSession) {
                    sessionExpired = true
                }
            }
        }
    }
    val api = Api(application, session)
    val push = PushNotifications(application, session, api)

    suspend fun registerDevice() {
        val preferences = getApplication<Application>().getSharedPreferences("installation", Context.MODE_PRIVATE)
        val id = preferences.getString("identifier", null) ?: UUID.randomUUID().toString().also {
            preferences.edit().putString("identifier", it).apply()
        }
        val registration = JSONObject()
            .put("deviceIdentifier", id)
            .put("deviceName", Build.MODEL.take(100))
            .put("deviceType", "Mobile")
            .put("operatingSystem", "Android")
            .put("applicationName", "Kotlin")
        try {
            api.json("me/devices", "POST", registration)
        } catch (error: CancellationException) {
            throw error
        } catch (_: Exception) {
            android.util.Log.w("Workspace", "Device registration unavailable.")
        }
    }

    var signedIn by mutableStateOf(session.signedIn)
    var section by mutableStateOf("home")
    var unreadCount by mutableIntStateOf(0)
    var refreshStatus by mutableStateOf(RefreshStatus())
        private set
    private var unreadRequest: Job? = null
    private var inboxPolling: Job? = null
    var busy by mutableStateOf(false)
    var error by mutableStateOf("")
    var message by mutableStateOf("")
    var notificationStatus by mutableStateOf("Connecting…")
    private var hub: HubConnection? = null
    private var notifications: Job? = null
    private val preferences =
        application.getSharedPreferences("appearance", android.content.Context.MODE_PRIVATE)
    var dark by
        mutableStateOf<Boolean?>(
            when (preferences.getString("theme", "system")) {
                "dark" -> true
                "light" -> false
                else -> null
            }
        )

    init {
        viewModelScope.launch {
            PushEvents.tokenChanged.collect {
                if (session.signedIn) {
                    try {
                        push.sync()
                    } catch (_: Exception) {
                        // Retry on resume.
                    }
                }
            }
        }
        viewModelScope.launch {
            PushEvents.received.collect { timestamp ->
                if (timestamp > 0 && session.signedIn) {
                    message = "You have a new notification."
                    refreshUnread()
                }
            }
        }
        viewModelScope.launch {
            PushEvents.target.collect { target ->
                if (target != null && session.signedIn) {
                    PushEvents.target.value = null
                    push.acknowledgeOpen(target)
                    section = "notifications"
                    refreshUnread()
                }
            }
        }
    }

    fun chooseTheme(value: Boolean?) {
        dark = value
        preferences
            .edit()
            .putString(
                "theme",
                when (value) {
                    true -> "dark"
                    false -> "light"
                    else -> "system"
                },
            )
            .apply()
    }

    fun run(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = ""
        viewModelScope.launch {
            try {
                action()
            } catch (e: Exception) {
                error = e.message ?: e.toString()
            } finally {
                busy = false
            }
        }
    }

    fun refreshUnread(fromTimer: Boolean = false) {
        if (!session.signedIn) {
            unreadRequest?.cancel()
            unreadCount = 0
            if (!signedIn) {
                refreshStatus = RefreshStatus()
            }
            return
        }
        if (fromTimer && unreadRequest?.isActive == true) {
            return
        }
        unreadRequest?.cancel()
        unreadRequest = viewModelScope.launch {
            refreshStatus = RefreshStatus("Refreshing", System.currentTimeMillis())
            try {
                val result = api.json("notifications/unread-count") as org.json.JSONObject
                if (isActive && session.signedIn) {
                    unreadCount = result.getInt("unreadCount")
                    val finished = System.currentTimeMillis()
                    refreshStatus = refreshStatus.copy(status = "Refreshed", finishedAt = finished)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                if (isActive && session.signedIn) {
                    refreshStatus = refreshStatus.copy(status = "Failed", finishedAt = System.currentTimeMillis())
                }
            }
        }
    }

    fun setNotifications(active: Boolean) {
        inboxPolling?.cancel()
        if (active && signedIn) {
            inboxPolling = viewModelScope.launch {
                refreshUnread()
                while (isActive) {
                    delay(UNREAD_COUNT_INTERVAL_MS)
                    refreshUnread(fromTimer = true)
                }
            }
        } else {
            unreadRequest?.cancel()
            unreadCount = 0
            if (!signedIn) {
                refreshStatus = RefreshStatus()
            }
        }
        if (active && signedIn && notifications?.isActive == true) {
            return
        }
        if (active && signedIn) {
            viewModelScope.launch {
                try {
                    push.sync()
                } catch (_: Exception) {
                    // Retry registration when the app resumes or the user enables push again.
                }
                val target = PushEvents.target.value
                if (session.signedIn && target != null) {
                    PushEvents.target.value = null
                    push.acknowledgeOpen(target)
                    section = "notifications"
                    refreshUnread()
                }
            }
        }
        notifications?.cancel()
        notifications = null
        val previous = hub
        hub = null
        notificationStatus = "Disconnected"
        if (previous != null) {
            // stop() itself takes SignalR's state lock. Never acquire it on the UI
            // thread: an in-flight AppAuth refresh completes on that same thread.
            Completable.defer { previous.stop() }
                .subscribeOn(Schedulers.io())
                .subscribe({}, {})
        }
        if (!active || !signedIn) {
            return
        }
        val connection =
            HubConnectionBuilder.create(BuildConfig.NOTIFICATION_URL)
                .withAccessTokenProvider(
                    Single.fromCallable { runBlocking { session.token() } }
                        .subscribeOn(Schedulers.io())
                )
                .build()
        hub = connection
        notificationStatus = "Connecting"
        connection.onClosed {
            viewModelScope.launch {
                if (hub === connection) {
                    notificationStatus = "Disconnected"
                }
            }
        }
        connection.on(
            "ReceiveMessage",
            { text: String ->
                viewModelScope.launch {
                    if (!session.signedIn) {
                        return@launch
                    }
                    message = text
                }
            },
            String::class.java,
        )
        notifications =
            viewModelScope.launch(Dispatchers.IO) {
                while (isActive) {
                    try {
                        if (connection.connectionState == HubConnectionState.DISCONNECTED) {
                            withContext(Dispatchers.Main) {
                                notificationStatus = "Connecting"
                            }
                            connection.start().await()
                        }
                        val state = connection.connectionState.name.lowercase().replaceFirstChar { it.uppercase() }
                        withContext(Dispatchers.Main) {
                            notificationStatus = state
                        }
                    } catch (e: CancellationException) {
                        throw e
                    } catch (_: Exception) {
                        withContext(Dispatchers.Main) {
                            notificationStatus = "Disconnected"
                        }
                    }
                    delay(10000)
                }
            }
    }

    override fun onCleared() {
        setNotifications(false)
        session.close()
        super.onCleared()
    }
}
