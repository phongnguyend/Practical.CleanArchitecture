import '../../shared/widgets/screen_header.dart';

import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/home_button.dart';

class NotificationPlaygroundsScreen extends StatelessWidget {
  const NotificationPlaygroundsScreen({super.key, required this.onNavigate});

  final ValueChanged<String> onNavigate;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        ScreenHeader('Notifications'),
        const Text(
          'Choose a channel to compose a message and review its history.',
        ),
        Text(
          'Push notifications',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        HomeButton(label: 'Web Push', onPressed: () => onNavigate('webpush')),
        HomeButton(
          label: 'Mobile Push',
          onPressed: () => onNavigate('mobilepush'),
        ),
        Text('Messages', style: Theme.of(context).textTheme.titleMedium),
        HomeButton(label: 'In-App', onPressed: () => onNavigate('inapp')),
        HomeButton(label: 'Email', onPressed: () => onNavigate('email')),
        HomeButton(label: 'SMS', onPressed: () => onNavigate('sms')),
      ],
    );
  }
}
