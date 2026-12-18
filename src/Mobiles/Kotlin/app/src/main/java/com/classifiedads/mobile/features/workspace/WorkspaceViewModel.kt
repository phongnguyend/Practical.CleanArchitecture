package com.classifiedads.mobile.features.workspace

import android.app.Application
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

private const val UNREAD_COUNT_INTERVAL_MS = 30_000L

class WorkspaceViewModel(application: Application) : AndroidViewModel(application) {
    val session = Session(application)
    val api = Api(application, session)
    val push = PushNotifications(application, session, api)
    var signedIn by mutableStateOf(session.signedIn)
    var section by mutableStateOf("home")
    var unreadCount by mutableIntStateOf(0)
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
            return
        }
        if (fromTimer && unreadRequest?.isActive == true) {
            return
        }
        unreadRequest?.cancel()
        unreadRequest = viewModelScope.launch {
            try {
                val result = api.json("notifications/unread-count") as org.json.JSONObject
                if (isActive && session.signedIn) {
                    unreadCount = result.getInt("unreadCount")
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                // Keep the last count until the next refresh.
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
                        if (connection.connectionState == HubConnectionState.DISCONNECTED)
                            connection.start().await()
                        withContext(Dispatchers.Main) { notificationStatus = "Connected" }
                    } catch (e: CancellationException) {
                        throw e
                    } catch (_: Exception) {
                        withContext(Dispatchers.Main) { notificationStatus = "Reconnecting…" }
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
