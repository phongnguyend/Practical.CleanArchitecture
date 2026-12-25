import 'package:material_ui/material_ui.dart';

Map<DateTime?, List<Map<String, dynamic>>> messagesByDate(
  BuildContext context,
  List<dynamic> items,
) {
  final labels = MaterialLocalizations.of(context);
  final groups = <DateTime?, List<Map<String, dynamic>>>{};
  for (final item in items) {
    final value = item['createdAt'] as String? ?? '';
    final hasOffset = RegExp(r'(Z|[+-]\d{2}:\d{2})$').hasMatch(value);
    final local = DateTime.tryParse(hasOffset ? value : '${value}Z')?.toLocal();
    final day = local == null ? null : DateUtils.dateOnly(local);
    final time = local == null
        ? ''
        : labels.formatTimeOfDay(
            TimeOfDay.fromDateTime(local),
            alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
          );
    groups.putIfAbsent(day, () => []).add({...item, 'localTime': time});
  }
  return groups;
}

Color messageBackground(BuildContext context, bool unread) {
  final colors = Theme.of(context).colorScheme;
  return unread
      ? Color.alphaBlend(colors.primary.withValues(alpha: 0.12), colors.surface)
      : colors.surface;
}

class MessageDateHeader extends StatelessWidget {
  const MessageDateHeader(this.day, this.count, {super.key});

  final DateTime? day;
  final int count;

  @override
  Widget build(BuildContext context) {
    final date = day;
    final today = DateUtils.dateOnly(DateTime.now());
    final yesterday = DateTime(today.year, today.month, today.day - 1);
    final label = date == null
        ? ''
        : date == today
        ? 'Today'
        : date == yesterday
        ? 'Yesterday'
        : const ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][date.weekday -
              1];
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 12, bottom: 6),
      child: Semantics(
        header: true,
        child: Row(
          spacing: 10,
          children: [
            if (label.isNotEmpty)
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: colors.primaryContainer,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Text(
                  label,
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: colors.onPrimaryContainer,
                  ),
                ),
              ),
            Flexible(
              flex: 3,
              child: Text(
                date == null
                    ? 'Unknown date'
                    : MaterialLocalizations.of(context).formatShortDate(date),
                style: theme.textTheme.bodySmall?.copyWith(
                  color: colors.onSurfaceVariant,
                ),
              ),
            ),
            const Expanded(child: Divider()),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
              decoration: BoxDecoration(
                color: colors.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                '$count',
                style: theme.textTheme.labelMedium,
                semanticsLabel: '$count messages on this page',
              ),
            ),
          ],
        ),
      ),
    );
  }
}
