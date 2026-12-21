import '../../shared/widgets/screen_header.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';
import '../../shared/widgets/home_button.dart';
import '../notifications/refresh_status.dart';
import 'calendar_playground_screen.dart';
import 'contacts_playground_screen.dart';
import 'location_playground_screen.dart';
import 'media_playground_screen.dart';
import 'crashlytics_playground_screen.dart';
import 'diagnostics_screen.dart';
import 'notification_playgrounds_screen.dart';
import 'notification_playground.dart';
import 'playgrounds_screen.dart';
import 'sentry_playground_screen.dart';

class AdminScreen extends StatefulWidget {
  const AdminScreen({
    super.key,
    required this.services,
    this.onInboxChanged,
    this.onReauthenticate,
    this.refreshStatus = const RefreshStatus(),
  });
  final RefreshStatus refreshStatus;
  final AppServices services;
  final VoidCallback? onInboxChanged;
  final VoidCallback? onReauthenticate;

  @override
  State<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends State<AdminScreen> {
  String page = 'admin';

  void open(String target) {
    Scrollable.maybeOf(context)?.position.jumpTo(0);
    setState(() => page = target);
  }

  @override
  Widget build(BuildContext context) {
    if (page == 'calendar') {
      return SafeArea(child: CalendarPlaygroundScreen(onBack: () => open('playgrounds')));
    }
    if (page == 'contacts') {
      return SafeArea(child: ContactsPlaygroundScreen(onBack: () => open('playgrounds')));
    }
    final back = switch (page) {
      'admin' => null,
      'playgrounds' || 'diagnostics' => ('Back to Admin', 'admin'),
      'location' ||
      'media' ||
      'notification' ||
      'crashlytics' ||
      'sentry' => ('Back to Playgrounds', 'playgrounds'),
      _ => ('Back to Notifications', 'notification'),
    };
    return SingleChildScrollView(
      key: ValueKey(page),
      padding: MediaQuery.paddingOf(context) + const EdgeInsets.all(16),
      child: ScreenBack(
      label: back?.$1,
      go: () {
        if (back != null) {
          open(back.$2);
        }
      },
      child: switch (page) {
          'admin' => _AdminMenu(
            onOpen: () => open('playgrounds'),
            onDiagnostics: () => open('diagnostics'),
          ),
          'diagnostics' => DiagnosticsScreen(
            refresh: widget.refreshStatus,
            services: widget.services,
            onReauthenticate: widget.onReauthenticate,
            signalRStatus: () => widget.services.signalRStatus,
          ),
          'playgrounds' => PlaygroundsScreen(
            onNavigate: open,
          ),
          'location' => const LocationPlaygroundScreen(),
          'media' => const MediaPlaygroundScreen(),
          'notification' => NotificationPlaygroundsScreen(onNavigate: open),
          'crashlytics' => const CrashlyticsPlaygroundScreen(),
          'sentry' => const SentryPlaygroundScreen(),
          _ => NotificationPlayground(
            services: widget.services,
            channel: page,
            onInboxChanged: widget.onInboxChanged,
          ),
      },
      ),
    );
  }
}

class _AdminMenu extends StatelessWidget {
  const _AdminMenu({required this.onOpen, required this.onDiagnostics});

  final VoidCallback onDiagnostics;

  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Text('Admin', style: Theme.of(context).textTheme.titleLarge),
        HomeButton(label: 'Playgrounds', onPressed: onOpen),
        HomeButton(label: 'Diagnostics', onPressed: onDiagnostics),
      ],
    );
  }
}
