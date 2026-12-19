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
        Text('Playgrounds', style: Theme.of(context).textTheme.titleLarge),
        HomeButton(label: 'Notifications', onPressed: () => onNavigate('notification')),
        HomeButton(label: 'Crashlytics', onPressed: () => onNavigate('crashlytics')),
        HomeButton(label: 'Sentry', onPressed: () => onNavigate('sentry')),
      ],
    );
  }
}
