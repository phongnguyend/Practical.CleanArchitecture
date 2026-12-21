import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';
import '../../shared/widgets/screen_header.dart';
import '../notifications/refresh_status.dart';

class DiagnosticsScreen extends StatefulWidget {
  const DiagnosticsScreen({
    super.key,
    this.services,
    this.onReauthenticate,
    required this.refresh,
    required this.signalRStatus,
  });

  final AppServices? services;
  final VoidCallback? onReauthenticate;
  final RefreshStatus refresh;
  final String Function() signalRStatus;

  @override
  State<DiagnosticsScreen> createState() => _DiagnosticsScreenState();
}

class _DiagnosticsScreenState extends State<DiagnosticsScreen> {
  late final Timer timer;
  String? selected;
  DateTime now = DateTime.now().toUtc();

  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 1), (_) {
      setState(() => now = DateTime.now().toUtc());
    });
  }

  @override
  void dispose() {
    timer.cancel();
    super.dispose();
  }

  String timeAgo(DateTime at) {
    final elapsed = now.difference(at).abs();
    final (value, unit) = switch (elapsed.inSeconds) {
      < 60 => (elapsed.inSeconds.clamp(0, 59), 'second'),
      < 3600 => (elapsed.inMinutes, 'minute'),
      < 86400 => (elapsed.inHours, 'hour'),
      _ => (elapsed.inDays, 'day'),
    };
    final duration = '$value $unit${value == 1 ? '' : 's'}';
    return at.isAfter(now) && elapsed.inSeconds > 0
        ? 'in $duration'
        : '$duration ago';
  }

  Widget statusRow(String label, String status) {
    final (background, foreground) = switch (status) {
      'Connected' ||
      'Refreshed' => (const Color(0xFFDCFCE7), const Color(0xFF166534)),
      'Failed' ||
      'Disconnected' => (const Color(0xFFFFE4E6), const Color(0xFF9F1239)),
      _ => (const Color(0xFFFEF3C7), const Color(0xFF92400E)),
    };
    return Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 12,
      runSpacing: 6,
      children: [
        Text(label),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
          decoration: BoxDecoration(
            color: background,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Text(
            status,
            style: Theme.of(context).textTheme.labelLarge
                ?.copyWith(color: foreground),
          ),
        ),
      ],
    );
  }

  Widget time(String label, DateTime? at, String fallback) {
    if (at == null) {
      return Text(fallback);
    }
    return InkWell(
      onTap: () => setState(() => selected = selected == label ? null : label),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Text(
          selected == label
              ? '${at.toString().substring(0, 23)} UTC'
              : timeAgo(at),
          style: Theme.of(context).textTheme.titleSmall
              ?.copyWith(color: Theme.of(context).colorScheme.primary),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        ScreenHeader('Diagnostics'),
        const Divider(),
        Text('Notification refresh', style: theme.titleMedium),
        statusRow('Last refresh status', widget.refresh.status),
        Text('Last refresh started at', style: theme.bodyMedium),
        time('start', widget.refresh.startedAt, 'Not yet'),
        Text('Last refresh finished at', style: theme.bodyMedium),
        time('finish', widget.refresh.finishedAt, '-'),
        Text('Tap a time for UTC', style: theme.bodySmall),
        const Divider(),
        Text('SignalR', style: theme.titleMedium),
        statusRow('Connection status', widget.signalRStatus()),
        const Divider(),
        Text('Authentication', style: theme.titleMedium),
        for (final token in [
          'accessToken',
          if (widget.services?.hasRefreshToken == true) 'refreshToken',
        ])
          for (final claim in ['iat', 'exp']) ...[
            Text(
              "${token == 'accessToken' ? 'Access' : 'Refresh'} token ${claim == 'iat' ? 'issued' : 'expires'} at",
            ),
            time(
              '$token.$claim',
              widget.services?.tokenTime(token, claim),
              'Unavailable',
            ),
          ],
        if (widget.services?.hasRefreshToken != true)
          const Text('Refresh token: Not issued'),
        FilledButton.icon(
          onPressed: widget.onReauthenticate,
          icon: const Icon(Icons.login),
          label: const Text('Reauthenticate'),
        ),
      ],
    );
  }
}
