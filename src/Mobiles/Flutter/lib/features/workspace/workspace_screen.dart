import '../../core/services/device_registration.dart';
import '../../core/services/push_notifications.dart';
import '../notifications/notification_inbox.dart';
import '../notifications/refresh_status.dart';
import '../admin/admin_screen.dart';

import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/action_label.dart';
import '../../shared/widgets/floating_create_button.dart';

import '../../core/permission_keys.dart';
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

const requiredPermissions = {
  'configurationgroups': PermissionKeys.getConfigurationEntries,
  'files': PermissionKeys.getFiles,
  'users': PermissionKeys.getUsers,
  'roles': PermissionKeys.getRoles,
  'products': PermissionKeys.getProducts,
  'auditlogentries': PermissionKeys.getAuditLogs,
};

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
  String section = 'home', error = '';
  bool ready = false, busy = false;
  int unreadCount = 0;
  RefreshStatus refreshStatus = const RefreshStatus();
  static const unreadCountInterval = Duration(seconds: 30);
  Timer? inboxTimer;
  Timer? _restoreBars;
  bool _scrolling = false;

  bool _onScroll(ScrollUpdateNotification update) {
    if (update.metrics.axis != Axis.vertical ||
        update.metrics.outOfRange ||
        (update.scrollDelta ?? 0) == 0 ||
        (update.dragDetails == null && !_scrolling)) {
      return false;
    }
    if (!_scrolling) {
      setState(() => _scrolling = true);
    }
    _restoreBars?.cancel();
    _restoreBars = Timer(const Duration(milliseconds: 900), () {
      setState(() => _scrolling = false);
    });
    return false;
  }

  Widget _bar(Widget child, double direction) => AnimatedSlide(
    offset: Offset(0, _scrolling && widget.services.signedIn ? direction : 0),
    duration: const Duration(milliseconds: 180),
    child: ExcludeSemantics(excluding: _scrolling, child: child),
  );

  Completer<void>? unreadRequest;

  Future<void> refreshUnread({bool fromTimer = false}) async {
    if (!mounted ||
        !widget.services.signedIn ||
        (fromTimer && unreadRequest != null)) {
      return;
    }
    unreadRequest?.complete();
    final request = Completer<void>();
    unreadRequest = request;
    setState(() => refreshStatus = RefreshStatus.start());
    try {
      final result = await widget.services.api(
        'notifications/unread-count',
        abortTrigger: request.future,
      );
      if (mounted && widget.services.signedIn && !request.isCompleted) {
        setState(() {
          unreadCount = result['unreadCount'] as int;
          refreshStatus = refreshStatus.finish(success: true);
        });
      }
    } catch (_) {
      if (mounted && widget.services.signedIn && !request.isCompleted) {
        setState(() => refreshStatus = refreshStatus.finish(success: false));
      }
    } finally {
      if (unreadRequest == request) {
        unreadRequest = null;
      }
    }
  }

  final scaffoldKey = GlobalKey<ScaffoldState>();
  late final PushNotifications push = PushNotifications(widget.services);
  Future<void> openPush() async {
    final target = await push.consume();
    if (mounted && widget.services.signedIn && target != null) {
      scaffoldKey.currentState?.closeDrawer();
      setState(() => section = target);
    }
  }

  int adminVisit = 0;

  void showNotifications() => setState(() => section = 'notifications');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.services.onSessionExpired = promptSignIn;
    initialize();
    inboxTimer = Timer.periodic(unreadCountInterval, (_) {
      if (WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        unawaited(refreshUnread(fromTimer: true));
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

  Set<String> _permissions = {};
  int _permissionRequest = 0;

  Future<void> _loadPermissions() async {
    final request = ++_permissionRequest;
    try {
      final grants = await widget.services.api('me/permissions') as List;
      if (mounted && widget.services.signedIn && request == _permissionRequest) {
        setState(() {
          _permissions = grants.map((grant) => grant['key'] as String).toSet();
        });
      }
    } catch (_) {
      if (mounted && request == _permissionRequest) {
        setState(() => _permissions = {});
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Unable to load permissions. Reopen the menu to retry.')),
        );
      }
    }
  }

  Future<void> connect() async {
    unawaited(
      registerDevice(widget.services).catchError((Object _) {
        debugPrint('Device registration unavailable.');
      }),
    );
    unawaited(_loadPermissions());
    unawaited(refreshUnread());
    await push.sync().catchError((Object _) {});
    await openPush();
    await widget.services.startNotifications((message) {
      if (!mounted || !widget.services.signedIn) {
        return;
      }
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused && widget.services.lockSession()) {
      Navigator.of(context).popUntil((route) => route.isFirst);
      ScaffoldMessenger.of(context).hideCurrentSnackBar();
      setState(() {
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
    _restoreBars?.cancel();
    inboxTimer?.cancel();
    unreadRequest?.complete();
    unreadRequest = null;
    push.dispose();
    widget.services.onSessionExpired = null;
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

  bool prompting = false;

  Future<void> promptSignIn() async {
    if (!mounted || prompting || busy || !widget.services.signedIn) {
      return;
    }
    prompting = true;
    try {
      final accepted = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: const Text('Session expired'),
          content: const Text('Sign in again to continue.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: const ActionLabel('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: const ActionLabel('Sign in'),
            ),
          ],
        ),
      );
      if (accepted == true && mounted && widget.services.signedIn) {
        Navigator.of(context).popUntil((route) => route.isFirst);
        scaffoldKey.currentState?.closeDrawer();
        section = 'home';
        unreadCount = 0;
        refreshStatus = const RefreshStatus();
        await widget.services.stopNotifications();
        if (mounted) {
          await authenticate();
        }
      }
    } finally {
      prompting = false;
    }
  }

  Future<void> authenticate({bool out = false, bool reauthenticate = false}) async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      if (out) {
        await widget.services.stopNotifications();
        _permissionRequest++;
        _permissions.clear();
        await widget.services.logout();
        unreadCount = 0;
        refreshStatus = const RefreshStatus();
        section = 'home';
      } else {
        if (reauthenticate) {
          section = 'home';
          unreadCount = 0;
          refreshStatus = const RefreshStatus();
          await widget.services.stopNotifications();
        }
        await widget.services.login(reauthenticate: reauthenticate);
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
    'admin' => AdminScreen(
      key: ValueKey(adminVisit),
      onReauthenticate: busy ? null : () => authenticate(reauthenticate: true),
      refreshStatus: refreshStatus,
      services: widget.services,
      onInboxChanged: () => unawaited(refreshUnread()),
    ),
    'notifications' => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        NotificationInbox(
          services: widget.services,
          push: push,
          onChanged: () => unawaited(refreshUnread()),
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
                section = 'home';
              });
            },
          ),
      ],
    ),
  };
  Widget footerAction(String key, String title, String? icon) {
    final menu = key == 'menu';
    final selected = menu
        ? !const ['home', 'admin', 'notifications'].contains(section)
        : key == section;
    final badge = key == 'notifications' && unreadCount > 0;
    final theme = Theme.of(context);
    final color = selected
        ? (theme.brightness == Brightness.dark
              ? const Color(0xff87baff)
              : const Color(0xff1463d6))
        : theme.colorScheme.onSurface;
    void activate() {
      if (menu) {
        scaffoldKey.currentState?.openDrawer();
      } else if (key == 'notifications') {
        showNotifications();
      } else {
        setState(() {
          if (key == 'admin') {
            adminVisit++;
          }
          section = key;
        });
      }
    }

    return Expanded(
      child: Semantics(
        label: menu ? 'Open menu' : title,
        hint: badge ? '$unreadCount unread notifications' : null,
        selected: selected,
        button: true,
        onTap: activate,
        child: ExcludeSemantics(
          child: Tooltip(
            message: title,
            child: InkWell(
              onTap: activate,
              child: SizedBox(
                height: 64,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    if (selected)
                      Positioned(
                        top: 0,
                        left: 6,
                        right: 6,
                        child: Container(
                          height: 3,
                          decoration: BoxDecoration(
                            color: color,
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                      ),
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (icon == null)
                          Icon(Icons.menu, size: 25, color: color)
                        else
                          Image.asset(
                            'assets/icons/action_$icon.png',
                            width: 25,
                            height: 25,
                            color: color,
                          ),
                        const SizedBox(height: 4),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            title,
                            style: TextStyle(
                              color: color,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (badge)
                      PositionedDirectional(
                        top: 4,
                        end: 8,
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
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    key: scaffoldKey,
    onDrawerChanged: (open) {
      if (open) {
        unawaited(_loadPermissions());
      }
    },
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
                          for (final entry in destinations.entries.where((entry) {
                              final key = requiredPermissions[entry.key];
                              return key == null || _permissions.contains(key);
                            }))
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
                        if (await confirmAction(
                          context,
                          'Sign out of this device?',
                        )) {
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
    extendBody: widget.services.signedIn,
    extendBodyBehindAppBar: widget.services.signedIn && !busy && error.isEmpty,
    appBar: PreferredSize(
      preferredSize: const Size.fromHeight(kToolbarHeight),
      child: _bar(
        AppBar(
          automaticallyImplyLeading: false,
          title: const Text(
            'CLASSIFIED ADS (Flutter)',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
          ),
          actions: [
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
        -1,
      ),
    ),
    bottomNavigationBar: widget.services.signedIn
        ? _bar(
            SafeArea(
              top: false,
              child: Material(
                color: Theme.of(context).colorScheme.surface,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Divider(height: 1),
                    Row(
                      children: [
                        footerAction('home', 'Home', 'home'),
                        footerAction('admin', 'Admin', 'configuration'),
                        footerAction(
                          'notifications',
                          'Notifications',
                          'notifications',
                        ),
                        footerAction('menu', 'Menu', null),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            1,
          )
        : null,
    body: Builder(
      builder: (context) {
        final bars = MediaQuery.paddingOf(context);
        return Column(
          children: [
            if (busy) const LinearProgressIndicator(),
            if (error.isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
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
                child: NotificationListener<ScrollUpdateNotification>(
                  onNotification: _onScroll,
                  child:
                      const {
                        'home',
                        'notifications',
                        'auditlogentries',
                      }.contains(section)
                      ? SingleChildScrollView(
                          key: ValueKey(section),
                          padding: bars + const EdgeInsets.all(16),
                          child: screen(),
                        )
                      : FloatingActionVisibility(
                          visible: !_scrolling,
                          child: screen(),
                        ),
                ),
              ),
            ],
          ],
        );
      },
    ),
  );
}
