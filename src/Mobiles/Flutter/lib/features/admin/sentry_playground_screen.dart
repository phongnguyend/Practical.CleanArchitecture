import '../../shared/widgets/action_label.dart';
import '../../shared/widgets/screen_header.dart';

import 'package:material_ui/material_ui.dart';

import '../../core/diagnostics/sentry_reporting.dart';
import '../../shared/widgets/app_theme.dart';
import '../../shared/widgets/record_page.dart';

class SentryPlaygroundScreen extends StatefulWidget {
  const SentryPlaygroundScreen({super.key});

  @override
  State<SentryPlaygroundScreen> createState() => _SentryPlaygroundScreenState();
}

class _SentryPlaygroundScreenState extends State<SentryPlaygroundScreen> {
  String status = '';
  bool busy = false;

  Future<void> record() async {
    setState(() => busy = true);
    try {
      await SentryReporting.recordTest();
      if (mounted) {
        setState(
          () => status =
              'Test event recorded locally. Check Sentry for delivery.',
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() => status = 'Could not record the Sentry test event.');
      }
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final available = SentryReporting.available;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        ScreenHeader('Sentry'),
        if (!available) const Text('Sentry is not enabled for this build.'),
        const Text('Record a handled error while keeping the app open.'),
        FilledButton(
          onPressed: available && !busy ? record : null,
          child: const ActionLabel('Record non-fatal test event'),
        ),
        const Divider(),
        Text('Test crash', style: Theme.of(context).textTheme.titleMedium),
        const Text(
          'This closes the app immediately. Reopen it to send the report.',
        ),
        OutlinedButton(
          style: dangerButtonStyle(context),
          onPressed: available && !busy
              ? () async {
                  if (await confirmAction(
                        context,
                        'Crash this app now? Reopen it to send the test report.',
                      ) &&
                      mounted) {
                    await SentryReporting.crashForTest();
                  }
                }
              : null,
          child: const ActionLabel('Trigger test crash'),
        ),
        if (status.isNotEmpty) Semantics(liveRegion: true, child: Text(status)),
      ],
    );
  }
}
