import 'package:material_ui/material_ui.dart';

class ScreenBack extends InheritedWidget {
  const ScreenBack({super.key, required this.label, required this.go, required super.child});

  final String? label;
  final VoidCallback go;

  @override
  bool updateShouldNotify(ScreenBack oldWidget) =>
      label != oldWidget.label || go != oldWidget.go;
}

class ScreenHeader extends StatelessWidget {
  const ScreenHeader(this.title, {super.key, this.leading, this.onRefresh,
      this.refreshLabel = 'Refresh', this.busy = false});

  final String title;
  final Widget? leading;
  final VoidCallback? onRefresh;
  final String refreshLabel;
  final bool busy;

  static Widget action(String label, IconData icon, VoidCallback? go) =>
      SizedBox.square(
        dimension: 44,
        child: IconButton.outlined(
          tooltip: label,
          onPressed: go,
          style: IconButton.styleFrom(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
          icon: Icon(icon, size: 21),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final back = context.dependOnInheritedWidgetOfExactType<ScreenBack>();
    return Row(
      spacing: 10,
      children: [
        if (leading != null)
          leading!
        else if (back?.label != null)
          action(back!.label!, Icons.arrow_back, back.go),
        Expanded(child: Text(title, style: Theme.of(context).textTheme.headlineSmall)),
        if (onRefresh != null)
          action(refreshLabel, Icons.refresh, busy ? null : onRefresh),
      ],
    );
  }
}
