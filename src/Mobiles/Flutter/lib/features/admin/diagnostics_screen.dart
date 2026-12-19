import '../../shared/widgets/screen_header.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../notifications/refresh_status.dart';

class DiagnosticsScreen extends StatefulWidget {
  const DiagnosticsScreen({
    super.key,
    required this.refresh,
    required this.signalRStatus,
  });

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
    final elapsed = now.difference(at);
    final (value, unit) = switch (elapsed.inSeconds) {
      < 60 => (elapsed.inSeconds.clamp(0, 59), 'second'),
      < 3600 => (elapsed.inMinutes, 'minute'),
      < 86400 => (elapsed.inHours, 'hour'),
      _ => (elapsed.inDays, 'day'),
    };
    return '$value $unit${value == 1 ? '' : 's'} ago';
  }

  Widget time(String label, DateTime? at, String fallback) {
    if (at == null) {
      return Text(fallback);
    }
    return GestureDetector(
      onTap: () => setState(() => selected = selected == label ? null : label),
      child: Text(
        selected == label
            ? '${at.toString().substring(0, 23)} UTC'
            : timeAgo(at),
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
        const Text('Tap a time for UTC'),
        Text('Last refresh status', style: theme.labelLarge),
        Text(widget.refresh.status),
        Text('Last refresh started at', style: theme.labelLarge),
        time('start', widget.refresh.startedAt, 'Not yet'),
        Text('Last refresh finished at', style: theme.labelLarge),
        time('finish', widget.refresh.finishedAt, '-'),
        const Divider(),
        Text('SignalR', style: theme.titleMedium),
        Text('Connection status', style: theme.labelLarge),
        Text(widget.signalRStatus()),
      ],
    );
  }
}
