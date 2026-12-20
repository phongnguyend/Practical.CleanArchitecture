import 'package:material_ui/material_ui.dart';

import 'action_label.dart';

class FloatingActionVisibility extends InheritedWidget {
  const FloatingActionVisibility({
    super.key,
    required this.visible,
    required super.child,
  });

  final bool visible;

  @override
  bool updateShouldNotify(FloatingActionVisibility oldWidget) =>
      visible != oldWidget.visible;
}

class FloatingCreateButton extends StatelessWidget {
  const FloatingCreateButton({
    super.key,
    required this.label,
    required this.onPressed,
  });

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final actions = context
        .dependOnInheritedWidgetOfExactType<FloatingActionVisibility>();
    if (actions?.visible == false) {
      return const SizedBox.shrink();
    }
    return FilledButton(
      style: FilledButton.styleFrom(
        minimumSize: const Size(56, 56),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        elevation: 6,
      ),
      onPressed: onPressed,
      child: ActionLabel(label),
    );
  }
}
