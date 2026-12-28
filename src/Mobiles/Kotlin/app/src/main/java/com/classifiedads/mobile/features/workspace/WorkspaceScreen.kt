package com.classifiedads.mobile.features.workspace

import com.classifiedads.mobile.core.auth.PermissionKeys
import com.classifiedads.mobile.features.admin.AdminScreen
import com.classifiedads.mobile.features.notifications.NotificationInbox

import com.classifiedads.mobile.shared.ui.LocalFloatingActionsVisible
import com.classifiedads.mobile.shared.ui.LocalScrollSpace
import com.classifiedads.mobile.shared.ui.ActionLabel
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.LocalActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import kotlinx.coroutines.CancellationException
import org.json.JSONArray
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.unit.sp
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import com.classifiedads.mobile.R
import androidx.core.view.WindowCompat
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import com.classifiedads.mobile.features.auditlogs.AuditLogsScreen
import com.classifiedads.mobile.features.configurationgroups.ConfigurationEntryScreen
import com.classifiedads.mobile.features.files.StoredFileScreen
import com.classifiedads.mobile.features.products.ProductScreen
import com.classifiedads.mobile.features.roles.RoleScreen
import com.classifiedads.mobile.features.users.UserScreen
import com.classifiedads.mobile.shared.ui.HomeInfo
import com.classifiedads.mobile.shared.ui.AppTheme
import com.classifiedads.mobile.shared.ui.HomeButton
import kotlinx.coroutines.launch

private val requiredPermissions = mapOf(
    "configurationgroups" to PermissionKeys.GET_CONFIGURATION_ENTRIES,
    "files" to PermissionKeys.GET_FILES,
    "users" to PermissionKeys.GET_USERS,
    "roles" to PermissionKeys.GET_ROLES,
    "products" to PermissionKeys.GET_PRODUCTS,
    "auditlogentries" to PermissionKeys.GET_AUDIT_LOGS,
)

val destinations =
    listOf(
        "home" to "Home",
        "products" to "Products",
        "files" to "Files",
        "users" to "Users",
        "roles" to "Roles",
        "configurationgroups" to "Configuration Groups",
        "auditlogentries" to "Audit logs",
        "admin" to "Admin",
    )

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MobileApp(model: WorkspaceViewModel = viewModel()) {
    var adminVisit by remember { mutableIntStateOf(0) }
    val darkTheme = model.dark ?: isSystemInDarkTheme()
    val activity = LocalActivity.current
    SideEffect {
        activity?.window?.let { window ->
            WindowCompat.getInsetsController(window, window.decorView).apply {
                isAppearanceLightStatusBars = !darkTheme
                isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }
    val owner = LocalLifecycleOwner.current
    val snackbar = remember { SnackbarHostState() }
    var appearance by remember { mutableStateOf(false) }
    var signOut by remember { mutableStateOf(false) }
    val login =
        rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result
            ->
            model.run {
                model.session.complete(result.data)
                model.signedIn = model.session.signedIn
            }
        }
    fun signIn(reauthenticate: Boolean = false) {
        model.run {
            model.changingSession = true
            model.sessionExpired = false
            model.setNotifications(false)
            model.signedIn = false
            model.section = "home"
            try {
                try {
                    model.push.disable()
                } catch (_: Exception) {
                    // A rejected token must not block interactive sign-in.
                }
                login.launch(model.session.loginIntent(reauthenticate))
            } finally {
                model.changingSession = false
            }
        }
    }
    val logout =
        rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {}
    DisposableEffect(owner, model.signedIn) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_START) {
                model.setNotifications(true)
            } else if (event == Lifecycle.Event.ON_PAUSE) {
                model.setNotifications(false)
                if (model.session.lock()) {
                    model.signedIn = false
                    model.message = ""
                    snackbar.currentSnackbarData?.dismiss()
                    model.section = "home"
                }
            }
        }
        owner.lifecycle.addObserver(observer)
        model.setNotifications(owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED))
        onDispose {
            owner.lifecycle.removeObserver(observer)
            model.setNotifications(false)
        }
    }
    LaunchedEffect(model.message) {
        if (model.message.isNotEmpty()) {
            snackbar.showSnackbar(model.message)
            model.message = ""
        }
    }
    AppTheme(darkTheme) {
        val drawer = rememberDrawerState(DrawerValue.Closed)
        val scope = rememberCoroutineScope()
        var grants by remember(model.signedIn) { mutableStateOf(emptySet<String>()) }
        LaunchedEffect(model.signedIn) {
            if (model.signedIn) {
                model.registerDevice()
            }
        }
        LaunchedEffect(model.signedIn, drawer.targetValue) {
            if (model.signedIn && (drawer.targetValue == DrawerValue.Open || grants.isEmpty())) {
                try {
                    val data = model.api.json("me/permissions") as JSONArray
                    grants = (0 until data.length()).map { data.getJSONObject(it).getString("key") }.toSet()
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    grants = emptySet()
                    model.error = "Unable to load permissions. Reopen the menu to retry."
                }
            }
        }
        LaunchedEffect(model.signedIn, model.section) {
            if (drawer.targetValue == DrawerValue.Open) {
                drawer.close()
            }
        }
        ModalNavigationDrawer(
            drawerState = drawer,
            gesturesEnabled = model.signedIn && drawer.isOpen,
            drawerContent = {
                if (model.signedIn) {
                    ModalDrawerSheet(drawerState = drawer, modifier = Modifier.widthIn(max = 320.dp)) {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("Menu", Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
                            IconButton(onClick = { scope.launch { drawer.close() } }) {
                                Icon(painterResource(R.drawable.action_close), "Close menu", Modifier.size(20.dp))
                            }
                        }
                        HorizontalDivider()
                        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(12.dp)) {
                            destinations.filter { (key, _) ->
                                requiredPermissions[key]?.let { it in grants } ?: true
                            }.forEach { (key, title) ->
                                NavigationDrawerItem(
                                    label = { ActionLabel(title) },
                                    selected = model.section == key,
                                    onClick = {
                                        scope.launch {
                                            drawer.close()
                                            model.section = key
                                        }
                                    },
                                )
                            }
                        }
                        HorizontalDivider()
                        Box(Modifier.padding(12.dp)) {
                            HomeButton("Sign out", danger = true) {
                                scope.launch {
                                    drawer.close()
                                    signOut = true
                                }
                            }
                        }
                    }
                }
            },
        ) {
            var barsVisible by remember(model.section, model.signedIn) { mutableStateOf(true) }
            val scroll = remember(model.section, model.signedIn) {
                object : NestedScrollConnection {
                    private var restore: Job? = null

                    override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                        if (consumed.y != 0f && model.signedIn) {
                            barsVisible = false
                            restore?.cancel()
                            restore = scope.launch {
                                delay(900)
                                barsVisible = true
                            }
                        }
                        return Offset.Zero
                    }
                }
            }
            val slide by animateFloatAsState(if (barsVisible) 0f else 1f, tween(180), label = "workspace bars")
            val bar = if (barsVisible) Modifier else Modifier.clearAndSetSemantics {}
            Scaffold(
                modifier = Modifier.systemBarsPadding().consumeWindowInsets(WindowInsets.systemBars),
                topBar = {
                    Box(bar.graphicsLayer { translationY = -size.height * slide }) {
                        TopAppBar(
                            title = { Text("CLASSIFIED ADS (Kotlin)", style = MaterialTheme.typography.titleMedium) },
                            colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.background),
                            actions = {
                                Box {
                                    IconButton(onClick = { appearance = true }) {
                                        Icon(
                                            painterResource(R.drawable.action_theme),
                                            contentDescription = "Theme: ${if (model.dark == null) "System" else if (darkTheme) "Dark" else "Light"}",
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(22.dp),
                                        )
                                    }
                                    DropdownMenu(
                                        expanded = appearance,
                                        onDismissRequest = { appearance = false },
                                    ) {
                                        listOf("System" to null, "Light" to false, "Dark" to true)
                                            .forEach { (label, value) ->
                                                DropdownMenuItem(
                                                    text = { ActionLabel(label) },
                                                    onClick = {
                                                        model.chooseTheme(value)
                                                        appearance = false
                                                    },
                                                )
                                            }
                                    }
                                }
                            },
                        )
                    }
                },
                bottomBar = {
                    if (model.signedIn) {
                        Box(bar.graphicsLayer { translationY = size.height * slide }) {
                            WorkspaceFooter(model, darkTheme, { adminVisit++ }) {
                                scope.launch { drawer.open() }
                            }
                        }
                    }
                },
                snackbarHost = { SnackbarHost(snackbar) },
            ) { padding ->
                // The bars slide over a fixed viewport. Only the scroll content has insets.
                val overlay = model.signedIn && model.error.isEmpty()
                val scrollPadding = if (overlay) padding else PaddingValues(0.dp)
                val outerPadding = if (overlay) PaddingValues(0.dp) else padding
                CompositionLocalProvider(
                    LocalScrollSpace provides scrollPadding,
                    LocalFloatingActionsVisible provides barsVisible,
                ) {
                    Column(Modifier.padding(outerPadding).nestedScroll(scroll)) {
                        if (model.busy) {
                            LinearProgressIndicator(Modifier.fillMaxWidth())
                        }
                        if (model.error.isNotEmpty()) {
                            Surface(
                                Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                                color = MaterialTheme.colorScheme.errorContainer,
                                contentColor = MaterialTheme.colorScheme.onErrorContainer,
                                shape = MaterialTheme.shapes.small,
                            ) {
                                Row(Modifier.padding(start = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text(model.error, Modifier.weight(1f).padding(vertical = 12.dp).semantics {
                                        liveRegion = LiveRegionMode.Polite
                                    }, style = MaterialTheme.typography.bodyMedium)
                                    IconButton(onClick = { model.error = "" }) {
                                        Icon(painterResource(R.drawable.action_close), contentDescription = "Dismiss error", modifier = Modifier.size(20.dp))
                                    }
                                }
                            }
                        }
                        if (!model.signedIn) {
                            Column(
                                Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(16.dp),
                            ) {
                                Text(
                                    if (model.session.biometricEnabled) "Workspace locked" else "Your workspace, anywhere.",
                                    style = MaterialTheme.typography.headlineSmall,
                                )
                                if (model.session.biometricEnabled) {
                                    OutlinedButton(modifier = Modifier.fillMaxWidth(), enabled = !model.busy,
                                        onClick = { model.run {
                                            model.session.unlock(checkNotNull(activity))
                                            model.signedIn = model.session.signedIn
                                        } }) {
                                        ActionLabel("Unlock with biometrics")
                                    }
                                }
                                Button(modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp), shape = MaterialTheme.shapes.small,
                                    enabled = !model.busy,
                                    onClick = { signIn() },
                                ) {
                                    ActionLabel("Sign in")
                                }
                            }
                        } else {
                            key(model.section) {
                                val scrollState = rememberScrollState()
                                if (model.section == "admin") {
                                    key(adminVisit) {
                                        AdminScreen(model) { signIn(reauthenticate = true) }
                                    }
                                } else {
                                    val layout = if (model.section in setOf("home", "auditlogentries", "notifications")) {
                                        Modifier.verticalScroll(scrollState).padding(LocalScrollSpace.current).padding(16.dp)
                                    } else {
                                        Modifier
                                    }
                                    Column(
                                        Modifier.fillMaxWidth().weight(1f).then(layout),
                                        verticalArrangement = Arrangement.spacedBy(12.dp),
                                    ) {
                                        when (model.section) {
                                            "products" -> ProductScreen(model.api)
                                            "files" -> StoredFileScreen(model.api)
                                            "users" -> UserScreen(model.api)
                                            "roles" -> RoleScreen(model.api)
                                            "configurationgroups" -> ConfigurationEntryScreen(model.api)
                                            "auditlogentries" -> AuditLogsScreen(model.api)
                                            "notifications" -> {
                                                NotificationInbox(model)
                                            }
                                            else -> {
                                                HomeInfo()
                                                if (model.session.biometricEnabled || model.session.biometricAvailable()) {
                                                    HomeButton(if (model.session.biometricEnabled) "Disable biometric login" else "Enable biometric login") {
                                                        model.run {
                                                            if (model.session.biometricEnabled) {
                                                                model.session.disableBiometrics(checkNotNull(activity))
                                                            } else {
                                                                model.session.enableBiometrics(checkNotNull(activity))
                                                            }
                                                        }
                                                    }
                                                }
                                                if (model.session.biometricEnabled) {
                                                    HomeButton("Lock app") {
                                                        model.session.lock()
                                                        model.setNotifications(false)
                                                        model.signedIn = false
                                                        model.message = ""
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        if (model.sessionExpired && model.signedIn && !signOut) {
            AlertDialog(
                onDismissRequest = { model.sessionExpired = false },
                title = { Text("Session expired") },
                text = { Text("Sign in again to continue.") },
                dismissButton = {
                    OutlinedButton(onClick = { model.sessionExpired = false }) {
                        ActionLabel("Cancel")
                    }
                },
                confirmButton = {
                    Button(enabled = !model.busy, onClick = { signIn() }) {
                        ActionLabel("Sign in")
                    }
                },
            )
        }
        if (signOut) {
            AlertDialog(
                onDismissRequest = { signOut = false },
                title = { Text("Sign out of this device?") },
                dismissButton = { OutlinedButton(shape = MaterialTheme.shapes.small, onClick = { signOut = false }) { ActionLabel("Cancel") } },
                confirmButton = {
                    Button(shape = MaterialTheme.shapes.small,
                        onClick = {
                            signOut = false
                            model.run {
                                model.setNotifications(false)
                                try {
                                    model.push.disable()
                                } catch (_: Exception) {
                                    // Sign-out remains available while offline.
                                }
                                model.sessionExpired = false
                                val intent = model.session.logoutIntent()
                                model.signedIn = false
                                model.section = "home"
                                if (intent != null) {
                                    logout.launch(intent)
                                }
                            }
                        }
                    ) {
                        ActionLabel("Confirm")
                    }
                },
            )
        }
    }
}

@Composable
private fun WorkspaceFooter(model: WorkspaceViewModel, dark: Boolean, resetAdmin: () -> Unit, openMenu: () -> Unit) {
    Surface {
        Column(Modifier.navigationBarsPadding()) {
            HorizontalDivider()
            Row(Modifier.fillMaxWidth()) {
                val items = listOf("home" to "Home", "admin" to "Admin", "notifications" to "Notifications", "menu" to "Menu")
                for ((key, title) in items) {
                    val active = if (key == "menu") items.none { it.first == model.section } else key == model.section
                    val color = when {
                        !active -> MaterialTheme.colorScheme.onSurface
                        dark -> Color(0xFF87BAFF)
                        else -> Color(0xFF1463D6)
                    }
                    Box(
                        Modifier.weight(1f).heightIn(min = 64.dp)
                            .semantics { selected = active }
                            .clickable(role = androidx.compose.ui.semantics.Role.Button) {
                                if (key == "menu") {
                                    openMenu()
                                } else {
                                    if (key == "admin") {
                                        resetAdmin()
                                    }
                                    model.section = key
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (active) {
                            Spacer(Modifier.align(Alignment.TopCenter).fillMaxWidth(.88f).height(3.dp).background(color))
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(vertical = 8.dp)) {
                            if (key == "menu") {
                                Canvas(Modifier.size(25.dp).semantics { contentDescription = "Open menu" }) {
                                    for (y in listOf(.22f, .5f, .78f)) {
                                        drawLine(color, androidx.compose.ui.geometry.Offset(2.dp.toPx(), size.height * y),
                                            androidx.compose.ui.geometry.Offset(size.width - 2.dp.toPx(), size.height * y), 2.dp.toPx())
                                    }
                                }
                            } else {
                                val icon = when (key) {
                                    "home" -> R.drawable.action_home
                                    "admin" -> R.drawable.action_configuration
                                    else -> R.drawable.action_notifications
                                }
                                Icon(painterResource(icon), null, Modifier.size(25.dp), tint = color)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(title, color = color, fontSize = 11.sp, lineHeight = 15.sp, style = MaterialTheme.typography.labelMedium)
                        }
                        if (key == "notifications" && model.unreadCount > 0) {
                            Badge(Modifier.align(Alignment.TopEnd).padding(top = 4.dp, end = 8.dp).semantics {
                                contentDescription = "${model.unreadCount} unread notifications"
                            }) {
                                Text(if (model.unreadCount > 99) "99+" else model.unreadCount.toString())
                            }
                        }
                    }
                }
            }
        }
    }
}
