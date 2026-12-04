import 'package:material_ui/material_ui.dart';

import 'action_label.dart';
import 'app_theme.dart';

class HomeButton extends StatelessWidget {
  const HomeButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.danger = false,
  });
  final String label;
  final VoidCallback onPressed;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SizedBox(
      width: double.infinity,
      child: TextButton(
        onPressed: onPressed,
        style: danger
            ? dangerButtonStyle(context)
            : TextButton.styleFrom(
                minimumSize: const Size(double.infinity, 48),
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                foregroundColor: theme.colorScheme.onSurface,
                backgroundColor: theme.brightness == Brightness.dark
                    ? const Color(0xff1e293b)
                    : Colors.white,
                side: BorderSide(color: theme.colorScheme.outline),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
                textStyle: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
        child: ActionLabel(label),
      ),
    );
  }
}
