import '../../core/services/push_notifications.dart';
import '../notifications/push_inbox.dart';
import '../admin/admin_screen.dart';

import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/action_label.dart';

import '../../core/services/app_services.dart';
import '../../shared/widgets/record_widgets.dart';
import '../../shared/widgets/record_page.dart';
import '../../shared/widgets/home_button.dart';
import '../products/screen.dart';
import '../files/screen.dart';
import '../users/screen.dart';
import '../roles/screen.dart';
import '../configurationgroups/screen.dart';
import '../auditlogs/screen.dart';

const destinations = {
  'home': 'Home',
  'products': 'Products',
  'files': 'Files',
  'users': 'Users',
  'roles': 'Roles',
  'configurationgroups': 'Configuration Groups',
  'auditlogentries': 'Audit logs',
  'admin': 'Admin',
};

class Workspace extends StatefulWidget {
  const Workspace({
    super.key,
    required this.services,
    required this.theme,
    this.themeMode = ThemeMode.system,
  });
  final AppServices services;
  final ValueChanged<ThemeMode> theme;
  final ThemeMode themeMode;
  @override
  State<Workspace> createState() => _WorkspaceState();
}

class _WorkspaceState extends State<Workspace> with WidgetsBindingObserver {
  String section = 'home', error = '', status = 'Connecting...';
  bool ready = false, busy = false;
  int unreadCount = 0;
  Timer? inboxTimer;
  Future<void> refreshUnread() async {
    if (!widget.services.signedIn) {
      return;
    }
    try {
      final result = await widget.services.api('notifications/unread-count');
      if (mounted && widget.services.signedIn) {
        setState(() => unreadCount = result['unreadCount'] as int);
      }
    } catch (_) {
      // Retry on the next foreground refresh.
    }
  }

  final scaffoldKey = GlobalKey<ScaffoldState>();
  final List<String> feed = [];
  late final PushNotifications push = PushNotifications(widget.services);
  Future<void> openPush() async {
    final target = await push.consume();
    if (mounted && widget.services.signedIn && target != null) {
      scaffoldKey.currentState?.closeDrawer();
      setState(() => section = target);
    }
  }

  void showNotifications() => setState(() => section = 'notifications');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    initialize();
    inboxTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        unawaited(refreshUnread());
      }
    });
  }

  Future<void> initialize() async {
    try {
      widget.services.beforeSessionChange = () =>
          push.disable().catchError((Object _) {});
      await push.initialize(() => unawaited(openPush()), () {
        unawaited(refreshUnread());
        if (mounted && widget.services.signedIn) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('You have a new notification.')),
          );
        }
      });
      await widget.services.restore();
      if (widget.services.signedIn) await connect();
    } catch (e) {
      error = e.toString();
    }
    if (mounted) setState(() => ready = true);
  }

  Future<void> connect() async {
    unawaited(refreshUnread());
    await push.sync().catchError((Object _) {});
    await openPush();
    await widget.services.startNotifications(
      (message) {
        if (!mounted || !widget.services.signedIn) {
          return;
        }
        setState(() {
          feed.insert(0, message);
          if (feed.length > 100) feed.removeLast();
        });
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(message)));
      },
      status: (value) {
        if (mounted) setState(() => status = value);
      },
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && widget.services.lockSession()) {
      Navigator.of(context).popUntil((route) => route.isFirst);
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      setState(() {
        feed.clear();
        section = 'home';
      });
    }
    if (state == AppLifecycleState.resumed && widget.services.signedIn) {
      unawaited(connect());
    } else if (state != AppLifecycleState.resumed) {
      unawaited(widget.services.stopNotifications());
    }
  }

  @override
  void dispose() {
    inboxTimer?.cancel();
    push.dispose();
    widget.services.beforeSessionChange = null;
    WidgetsBinding.instance.removeObserver(this);
    unawaited(widget.services.stopNotifications());
    super.dispose();
  }

  Future<void> biometricAction(Future<void> Function() action) async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await action();
      if (widget.services.signedIn) {
        await connect();
      }
    } catch (_) {
      error = 'Biometric authentication did not complete. Try again or sign in with Identity Server.';
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  Future<void> authenticate({bool out = false}) async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      if (out) {
        await widget.services.stopNotifications();
        await widget.services.logout();
        feed.clear();
        section = 'home';
      } else {
        await widget.services.login();
        await connect();
      }
    } catch (e) {
      error = e.toString();
    }
    if (mounted) setState(() => busy = false);
  }

  Widget screen() => switch (section) {
    'products' => ProductScreen(services: widget.services),
    'files' => StoredFileScreen(services: widget.services),
    'users' => UserScreen(services: widget.services),
    'roles' => RoleScreen(services: widget.services),
    'configurationgroups' => ConfigurationEntryScreen(
      services: widget.services,
    ),
    'auditlogentries' => AuditLogsScreen(services: widget.services),
    'admin' => AdminScreen(services: widget.services),
    'notifications' => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Notifications', style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 16),
        Text(status),
        PushInbox(
          services: widget.services,
          push: push,
          onChanged: () => unawaited(refreshUnread()),
        ),
        if (feed.isEmpty)
          const Text('Live messages appear here while the app is active.'),
        for (final message in feed)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(message),
            ),
          ),
      ],
    ),
    _ => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        HomeInfo(openProject: widget.services.openProject),
        HomeButton(
          label: widget.services.biometricEnabled
              ? 'Disable biometric login'
              : 'Enable biometric login',
          onPressed: () => biometricAction(
            widget.services.biometricEnabled
                ? widget.services.disableBiometrics
                : widget.services.enableBiometrics,
          ),
        ),
        if (widget.services.biometricEnabled)
          HomeButton(
            label: 'Lock app',
            onPressed: () {
              widget.services.lockSession();
              setState(() {
                feed.clear();
                section = 'home';
              });
            },
          ),
      ],
    ),
  };
  @override
  Widget build(BuildContext context) => Scaffold(
    key: scaffoldKey,
    drawer: widget.services.signedIn
        ? Drawer(
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Menu',
                            style: Theme.of(context).textTheme.titleLarge,
                          ),
                        ),
                        IconButton(
                          icon: const Icon(
                            Icons.close,
                            semanticLabel: 'Close menu',
                          ),
                          onPressed: () => Navigator.pop(context),
                        ),
                      ],
                    ),
                    const Divider(),
                    Expanded(
                      child: ListView(
                        padding: EdgeInsets.zero,
                        children: [
                          for (final entry in destinations.entries)
                            ListTile(
                              selected: section == entry.key,
                              selectedTileColor: Theme.of(context)
                                  .colorScheme
                                  .secondaryContainer,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                              title: ActionLabel(entry.value),
                              onTap: () {
                                Navigator.pop(context);
                                setState(() => section = entry.key);
                              },
                            ),
                        ],
                      ),
                    ),
                    const Divider(),
                    HomeButton(
                      label: 'Sign out',
                      danger: true,
                      onPressed: () async {
                        scaffoldKey.currentState?.closeDrawer();
                        if (await confirmAction(context, 'Sign out of this device?')) {
                          await authenticate(out: true);
                        }
                      },
                    ),
                  ],
                ),
              ),
            ),
          )
        : null,
    appBar: AppBar(
      titleSpacing: widget.services.signedIn ? 0 : null,
      leading: widget.services.signedIn
          ? IconButton(
              icon: const Icon(Icons.menu, semanticLabel: 'Open menu'),
              onPressed: () => scaffoldKey.currentState?.openDrawer(),
            )
          : null,
      title: const Text(
        'CLASSIFIED ADS (Flutter)',
        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
      actions: [
        if (widget.services.signedIn)
          Semantics(
            label: 'Notifications',
            hint: unreadCount > 0 ? '$unreadCount unread notifications' : null,
            button: true,
            onTap: showNotifications,
            child: ExcludeSemantics(
              child: IconButton(
                tooltip: 'Notifications',
                onPressed: showNotifications,
                padding: EdgeInsets.zero,
                icon: SizedBox.square(
                  dimension: 48,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Image.asset(
                        'assets/icons/action_notifications.png',
                        width: 20,
                        height: 20,
                        color: Theme.of(context).colorScheme.primary,
                        excludeFromSemantics: true,
                      ),
                      if (unreadCount > 0)
                        PositionedDirectional(
                          top: 4,
                          end: 4,
                          child: Badge(
                            label: Text(
                              unreadCount > 99 ? '99+' : '$unreadCount',
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        PopupMenuButton<ThemeMode>(
          tooltip: 'Theme',
          initialValue: widget.themeMode,
          onSelected: widget.theme,
          itemBuilder: (context) => [
            for (final mode in ThemeMode.values)
              PopupMenuItem(value: mode, child: ActionLabel(mode.name)),
          ],
          icon: Image.asset(
            'assets/icons/action_theme.png',
            width: 20,
            height: 20,
            color: Theme.of(context).colorScheme.primary,
            excludeFromSemantics: true,
          ),
        ),
      ],
    ),
    body: SafeArea(
      child: Column(
        children: [
          if (busy) const LinearProgressIndicator(),
          if (error.isNotEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Material(
                color: Theme.of(context).colorScheme.errorContainer,
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.only(left: 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Semantics(
                          liveRegion: true,
                          child: Text(
                            error,
                            style: TextStyle(
                              fontSize: 14,
                              color: Theme.of(context)
                                  .colorScheme
                                  .onErrorContainer,
                            ),
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Dismiss error',
                        onPressed: () => setState(() => error = ''),
                        icon: const Icon(Icons.close, size: 20),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          if (!ready)
            const CircularProgressIndicator()
          else if (!widget.services.signedIn)
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      widget.services.biometricEnabled
                          ? 'Workspace locked'
                          : 'Your workspace, anywhere.',
                      style: Theme.of(context).textTheme.headlineSmall
                          ?.copyWith(fontSize: 24),
                    ),
                    const SizedBox(height: 16),
                    if (widget.services.biometricEnabled)
                      OutlinedButton(
                        onPressed: busy
                            ? null
                            : () => biometricAction(
                                widget.services.unlockSession,
                              ),
                        child: const ActionLabel('Unlock with biometrics'),
                      ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: busy ? null : () => authenticate(),
                      child: const ActionLabel('Sign in'),
                    ),
                  ],
                ),
              ),
            )
          else ...[
            Expanded(
              child: SingleChildScrollView(
                key: ValueKey(section),
                padding: const EdgeInsets.all(16),
                child: screen(),
              ),
            ),
          ],
        ],
      ),
    ),
  );
}
