import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';
import '../../shared/widgets/home_button.dart';
import 'notification_playgrounds.dart';
import 'crashlytics_playground.dart';
import 'sentry_playground.dart';

class AdminScreen extends StatefulWidget {
  const AdminScreen({super.key, required this.services, this.onInboxChanged});
  final AppServices services;
  final VoidCallback? onInboxChanged;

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
    final heading = Theme.of(context).textTheme.titleLarge;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        if (page == 'admin') ...[
          Text('Admin', style: heading),
          HomeButton(
            label: 'Playgrounds',
            onPressed: () => open('playgrounds'),
          ),
        ] else if (page == 'playgrounds') ...[
          HomeButton(label: 'Back to Admin', onPressed: () => open('admin')),
          Text('Playgrounds', style: heading),
          HomeButton(label: 'Web Push', onPressed: () => open('webpush')),
          HomeButton(label: 'Mobile Push', onPressed: () => open('mobilepush')),
          HomeButton(label: 'In-App', onPressed: () => open('inapp')),
          HomeButton(label: 'Email', onPressed: () => open('email')),
          HomeButton(label: 'SMS', onPressed: () => open('sms')),
          HomeButton(
            label: 'Crashlytics',
            onPressed: () => open('crashlytics'),
          ),
          HomeButton(label: 'Sentry', onPressed: () => open('sentry')),
        ] else ...[
          HomeButton(
            label: 'Back to Playgrounds',
            onPressed: () => open('playgrounds'),
          ),
          if (page == 'crashlytics')
            const CrashlyticsPlayground()
          else if (page == 'sentry')
            const SentryPlayground()
          else
            NotificationPlaygrounds(
              services: widget.services,
              channel: page,
              onInboxChanged: widget.onInboxChanged,
            ),
        ],
      ],
    );
  }
}
