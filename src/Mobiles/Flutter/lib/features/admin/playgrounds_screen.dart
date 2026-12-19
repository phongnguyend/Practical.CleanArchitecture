import '../../shared/widgets/screen_header.dart';

import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/home_button.dart';

class PlaygroundsScreen extends StatelessWidget {
  const PlaygroundsScreen({super.key, required this.onNavigate});

  final ValueChanged<String> onNavigate;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        ScreenHeader('Playgrounds'),
        HomeButton(
          label: 'Notifications',
          onPressed: () => onNavigate('notification'),
        ),
        Text('Device tools', style: Theme.of(context).textTheme.titleMedium),
        HomeButton(label: 'Calendar', onPressed: () => onNavigate('calendar')),
        HomeButton(label: 'Contacts', onPressed: () => onNavigate('contacts')),
        HomeButton(label: 'Media', onPressed: () => onNavigate('media')),
        HomeButton(label: 'Location', onPressed: () => onNavigate('location')),
        Text('Error reporting', style: Theme.of(context).textTheme.titleMedium),
        HomeButton(
          label: 'Crashlytics',
          onPressed: () => onNavigate('crashlytics'),
        ),
        HomeButton(label: 'Sentry', onPressed: () => onNavigate('sentry')),
      ],
    );
  }
}
