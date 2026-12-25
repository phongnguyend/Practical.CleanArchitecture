import '../../shared/widgets/screen_header.dart';

import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';
import 'message_dates.dart';
import '../../core/services/push_notifications.dart';
import '../../shared/widgets/pagination.dart';

class NotificationInbox extends StatefulWidget {
  const NotificationInbox({
    super.key,
    required this.services,
    required this.push,
    required this.onChanged,
  });
  final AppServices services;
  final PushNotifications push;
  final VoidCallback onChanged;
  @override
  State<NotificationInbox> createState() => _NotificationInboxState();
}

class _NotificationInboxState extends State<NotificationInbox> {
  List<dynamic> items = [];
  int page = 1, total = 0;
  bool busy = false, testing = false;
  String error = '';
  @override
  void initState() {
    super.initState();
    run(() async {
      testing =
          (await widget.services.api(
            'notifications/status',
          ))['allowTestMessages'] ==
          true;
      await refresh();
    });
  }

  Future<void> run(Future<void> Function() action) async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await action();
    } catch (e) {
      error = e.toString();
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  Future<void> refresh() async {
    final result = await widget.services.api('notifications/inbox?page=$page');
    items = result['items'] as List<dynamic>;
    total = result['total'] as int;
    widget.onChanged();
  }

  Widget button(String label, IconData icon, Future<void> Function()? action) =>
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: OutlinedButton.icon(
          onPressed: busy || action == null ? null : () => run(action),
          icon: Icon(icon),
          label: Text(label),
        ),
      );

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      ScreenHeader(
        'Notifications',
        busy: busy,
        refreshLabel: 'Refresh inbox',
        onRefresh: () => run(refresh),
      ),
      const SizedBox(height: 12),
      Text(
        'Device notifications',
        style: Theme.of(context).textTheme.titleMedium,
      ),
      const SizedBox(height: 12),
      if (!pushConfigured)
        const Text('Push notifications are not configured for this build.'),
      button(
        'Enable notifications',
        Icons.notifications_active_outlined,
        pushConfigured ? widget.push.enable : null,
      ),
      button(
        'Disable notifications',
        Icons.notifications_off_outlined,
        pushConfigured ? widget.push.disable : null,
      ),
      if (testing)
        button('Send test notification', Icons.send_outlined, () async {
          await widget.services.api(
            'notifications/test',
            method: 'POST',
            body: {},
          );
          await refresh();
        }),
      if (error.isNotEmpty)
        Text(
          error,
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      const Divider(),
      Text('Saved messages', style: Theme.of(context).textTheme.titleMedium),
      const SizedBox(height: 12),
      if (items.isEmpty) const Text('No saved notifications yet.'),
      for (final day in messagesByDate(context, items).entries) ...[
        MessageDateHeader(day.key, day.value.length),
        for (final item in day.value)
          Card(
            color: messageBackground(context, item['readAt'] == null),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(
                color: Theme.of(context).colorScheme.outlineVariant,
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    item['title'] as String,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  Text(item['body'] as String),
                  const SizedBox(height: 8),
                  Text(
                    '${item['localTime']} / ${item['readAt'] == null ? 'Unread' : 'Read'}',
                  ),
                  if (item['readAt'] == null) ...[
                    const SizedBox(height: 12),
                    button(
                      'Mark as read',
                      Icons.open_in_new,
                      () async {
                        await widget.services.api(
                          'notifications/inbox/${item['id']}/read',
                          method: 'PUT',
                          body: {},
                        );
                        await refresh();
                      },
                    ),
                  ],
                ],
              ),
            ),
          ),
      ],
      Pagination(
        page: page,
        total: total,
        pageSize: 20,
        busy: busy,
        itemLabel: 'notifications',
        onPage: (value) => run(() async {
          page = value;
          await refresh();
        }),
      ),
    ],
  );
}
