import '../../shared/widgets/screen_header.dart';

import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';
import '../notifications/message_dates.dart';

class NotificationPlayground extends StatefulWidget {
  const NotificationPlayground({
    super.key,
    required this.services,
    required this.channel,
    this.onInboxChanged,
  });
  final AppServices services;
  final String channel;
  final VoidCallback? onInboxChanged;
  @override
  State<NotificationPlayground> createState() => _NotificationPlaygroundState();
}

class _NotificationPlaygroundState extends State<NotificationPlayground> {
  final from = TextEditingController(),
      recipient = TextEditingController(),
      subject = TextEditingController(),
      body = TextEditingController();
  bool busy = false;
  String error = '', message = '';
  Map<String, dynamic>? info;
  bool get webPush => widget.channel == 'webpush';
  bool get inApp => widget.channel == 'inapp';
  bool get forSelf => inApp || widget.channel == 'mobilepush' || webPush;
  bool get email => widget.channel == 'email';
  String get name => inApp
      ? 'In-App'
      : webPush
      ? 'Web Push'
      : forSelf
      ? 'Mobile Push'
      : email
      ? 'Email'
      : 'SMS';
  String get path => widget.channel == 'mobilepush'
      ? 'notifications/playground'
      : 'notifications/playgrounds/${widget.channel}';
  int get bodyLimit => forSelf
      ? 500
      : email
      ? 10000
      : 1600;
  @override
  void initState() {
    super.initState();
    run(refresh);
  }

  @override
  void dispose() {
    from.dispose();
    recipient.dispose();
    subject.dispose();
    body.dispose();
    super.dispose();
  }

  Future<void> refresh() async {
    info = Map<String, dynamic>.from(await widget.services.api(path));
  }

  Future<void> run(Future<void> Function() action) async {
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await action();
    } catch (_) {
      error = 'Unable to access messages. Check the fields and try again.';
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  void queue() {
    setState(() => message = '');
    if ((!forSelf && recipient.text.trim().isEmpty) ||
        body.text.trim().isEmpty ||
        ((email || forSelf) && subject.text.trim().isEmpty) ||
        (email && from.text.trim().isEmpty)) {
      setState(
        () => error = forSelf
            ? 'Title and message are required.'
            : 'Complete all required fields.',
      );
      return;
    }
    final pattern = RegExp(r'^[^\s@;]+@[^\s@;]+\.[^\s@;]+$');
    if (!forSelf &&
        (email
            ? !pattern.hasMatch(from.text.trim()) ||
                  !pattern.hasMatch(recipient.text.trim())
            : !RegExp(r'^\+[1-9][0-9]{7,14}$')
                  .hasMatch(recipient.text.trim()))) {
      setState(
        () => error = email ? 'Enter valid From and To email addresses.' : 'Enter a phone number in international format, for example +15551234567.',
      );
      return;
    }
    run(() async {
      await widget.services.api(
        path,
        method: 'POST',
        body: forSelf
            ? {'title': subject.text.trim(), 'body': body.text.trim()}
            : {
                'from': from.text.trim(),
                'recipient': recipient.text.trim(),
                'subject': subject.text.trim(),
                'body': body.text.trim(),
              },
      );
      message = inApp
          ? 'Notification created.'
          : 'Message queued successfully.';
      if (forSelf) {
        widget.onInboxChanged?.call();
      }
      await refresh();
    });
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 16,
    children: [
      ScreenHeader(
        name,
        busy: busy,
        refreshLabel: inApp ? 'Refresh messages' : 'Refresh queue',
        onRefresh: () => run(refresh),
      ),
      Text(
        inApp
            ? 'Create an unread notification in your own inbox.'
            : webPush
            ? 'Queue a notification for your own subscribed browsers.'
            : forSelf
            ? 'Queue a notification for your own registered devices.'
            : 'Queue a message for delivery by the existing $name worker.',
      ),
      if (info != null && !inApp)
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Text(
              'Provider: ${info!["provider"]}. ${forSelf ? "${webPush ? 'Browser subscriptions' : 'Registered devices'}: ${info!["deviceCount"]}. " : ""}${info!["provider"] == "Fake" ? "Delivery is simulated; no message is sent." : "Queued messages may be delivered to the specified recipient."}',
            ),
          ),
        ),
      if (email)
        TextField(
          controller: from,
          enabled: !busy,
          maxLength: 254,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(labelText: 'From'),
        ),
      if (!forSelf)
        TextField(
          controller: recipient,
          enabled: !busy,
          maxLength: email ? 254 : 16,
          keyboardType: email
              ? TextInputType.emailAddress
              : TextInputType.phone,
          decoration: InputDecoration(
            labelText: email ? 'To' : 'Phone number',
            helperText: email
                ? null
                : 'International format, for example +15551234567.',
          ),
        ),
      if (email || forSelf)
        TextField(
          controller: subject,
          enabled: !busy,
          maxLength: forSelf ? 100 : 200,
          decoration: InputDecoration(labelText: forSelf ? 'Title' : 'Subject'),
        ),
      TextField(
        controller: body,
        enabled: !busy,
        maxLength: bodyLimit,
        minLines: 3,
        maxLines: 6,
        decoration: const InputDecoration(labelText: 'Message'),
      ),
      if (forSelf && !inApp)
        const Text('Push notifications open the Notifications screen.'),
      FilledButton.icon(
        onPressed: busy || info == null ? null : queue,
        icon: const Icon(Icons.send_outlined),
        label: Text(inApp ? 'Create notification' : 'Queue message'),
      ),
      if (error.isNotEmpty)
        Text(
          error,
          style: TextStyle(color: Theme.of(context).colorScheme.error),
        ),
      if (message.isNotEmpty) Text(message),
      const Divider(),
      Text('Recent messages', style: Theme.of(context).textTheme.titleMedium),
      if (info != null && (info!['items'] as List).isEmpty)
        Text(inApp ? 'No notifications yet.' : 'No queued messages yet.'),
      for (final day in messagesByDate(
        context,
        info?['items'] ?? [],
      ).entries) ...[
        MessageDateHeader(day.key, day.value.length),
        for (final item in day.value)
          Card(
            color: inApp
                ? messageBackground(context, item['status'] == 'Unread')
                : null,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 8,
                children: [
                  if ((item['title'] as String?)?.isNotEmpty == true)
                    Text(
                      item['title'],
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  if (!forSelf) Text('To: ${item["recipient"]}'),
                  Text(item['body']),
                  Text(
                    item['localTime'],
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  Text(
                    inApp
                        ? item['status']
                        : forSelf
                        ? 'Pending: ${item["pending"]} / Completed: ${item["completed"]} / Failed: ${item["failed"]}'
                        : '${item["status"]} / Attempts: ${item["attempts"]}',
                  ),
                ],
              ),
            ),
          ),
      ],
    ],
  );
}
