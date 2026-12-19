import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/action_label.dart';

import 'device_screen.dart';

class CalendarPlaygroundScreen extends StatefulWidget {
  const CalendarPlaygroundScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  State<CalendarPlaygroundScreen> createState() => _CalendarPlaygroundScreenState();
}

DateTime dayOf(DateTime date) => DateTime(date.year, date.month, date.day);
DateTime fromMs(int time) => DateTime.fromMillisecondsSinceEpoch(time);

class _CalendarPlaygroundScreenState extends DeviceScreen<CalendarPlaygroundScreen> {
  DateTime date = dayOf(DateTime.now());
  String mode = 'Details';
  DateTime month(int offset) => DateTime(date.year, date.month + offset);
  MaterialLocalizations get labels => MaterialLocalizations.of(context);

  @override
  String get title => 'Calendar';
  @override
  VoidCallback get back => widget.onBack;
  @override
  String get addLabel => 'Add event';
  @override
  bool get writable => rows('sources').isNotEmpty;
  @override
  RecordData get query => {
    'start': month(0).millisecondsSinceEpoch,
    'end': month(1).millisecondsSinceEpoch,
  };
  @override
  void add() => edit({});

  void select(DateTime value) {
    final changed = value.month != date.month || value.year != date.year;
    setState(() => date = value);
    if (changed) {
      reload();
    }
  }

  Future<void> edit(RecordData event) async {
    final result = await showDialog<RecordData>(
      context: context,
      builder: (ctx) =>
          EventEditor(event: event, date: date, sources: rows('sources')),
    );
    if (!mounted || result == null) {
      return;
    }
    if (result.isEmpty) {
      await delete(event);
    } else {
      await send('save', result);
    }
  }

  Widget buildDay(Map<DateTime, List<RecordData>> days, int number) {
    final day = DateTime(date.year, date.month, number);
    final events = days[day];
    if (events == null) {
      return const SizedBox.shrink();
    }
    final height = mode == 'Compact'
        ? 46.0
        : mode == 'Stacked'
        ? 58.0
        : events.length > 1
        ? 80.0
        : 64.0;
    return SizedBox(height: height, child: cell(day, events));
  }

  Widget cell(DateTime day, List<RecordData> events) {
    final selected = day == date;
    final today = day == dayOf(DateTime.now());
    final colors = events.map((e) => Color(e['color']).withAlpha(255)).toSet();
    return Semantics(
      label:
          'Day ${day.day}, ${labels.formatMonthYear(day)}, ${events.length} events',
      button: true,
      selected: selected,
      excludeSemantics: true,
      onTap: () => select(day),
      child: InkWell(
        onTap: () => select(day),
        child: Column(
          spacing: 2,
          children: [
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? accent : null,
                border: today ? Border.all(color: accent, width: 2) : null,
              ),
              child: Text(
                day.day.toString(),
                style: TextStyle(
                  fontSize: 16,
                  color: selected
                      ? Colors.white
                      : today
                      ? accent
                      : null,
                  fontWeight: selected || today
                      ? FontWeight.bold
                      : FontWeight.normal,
                ),
              ),
            ),
            if (mode == 'Compact')
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                spacing: 2,
                children: [
                  for (final color in colors.take(4))
                    Container(
                      width: 5,
                      height: 5,
                      decoration: BoxDecoration(
                        color: color,
                        shape: BoxShape.circle,
                      ),
                    ),
                ],
              )
            else
              for (final event in events.take(mode == 'Details' ? 2 : 3))
                Container(
                  margin: const EdgeInsets.symmetric(horizontal: 1),
                  height: mode == 'Details' ? 18 : 4,
                  padding: const EdgeInsets.symmetric(horizontal: 3),
                  width: mode == 'Details' ? double.infinity : 30,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(5),
                    color: Color(event['color'])
                        .withAlpha(mode == 'Details' ? 50 : 255),
                  ),
                  child: mode == 'Details'
                      ? Text(
                          event['title'],
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                          ),
                        )
                      : null,
                ),
          ],
        ),
      ),
    );
  }

  Future<void> pickDay() async {
    final value = await showDatePicker(
      context: context,
      initialDate: date,
      firstDate: DateTime(1900),
      lastDate: DateTime(2200),
    );
    if (mounted && value != null) {
      select(value);
    }
  }

  Widget agendaItem(RecordData event) {
    String time(int ms) =>
        labels.formatTimeOfDay(TimeOfDay.fromDateTime(fromMs(ms)));
    final details = [
      event['calendar'],
      event['location'],
    ].where((v) => v != '').join('  \u00b7  ');
    return panel(
      ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 6),
        leading: Container(
          width: 4,
          height: 56,
          decoration: BoxDecoration(
            color: Color(event['color']).withAlpha(255),
            borderRadius: BorderRadius.circular(4),
          ),
        ),
        minLeadingWidth: 4,
        title: Text(
          event['allDay']
              ? 'All day'
              : '${time(event["start"])} - ${time(event["end"])}',
          style: TextStyle(color: muted, fontSize: 14),
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              event['title'] == '' ? 'Untitled' : event['title'],
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(details, style: TextStyle(color: muted, fontSize: 14)),
          ],
        ),
        trailing: Icon(
          event['editable'] ? Icons.chevron_right : Icons.lock_outline,
          color: muted,
          size: 20,
        ),
        onTap: event['editable'] ? () => edit(event) : null,
      ),
    );
  }

  @override
  Widget content() {
    final first = labels.firstDayOfWeekIndex;
    final offset = (month(0).weekday - first) % 7;
    final items = rows('items');
    final days = <DateTime, List<RecordData>>{};
    for (
      var day = month(0);
      day.isBefore(month(1));
      day = DateTime(day.year, day.month, day.day + 1)
    ) {
      final end = DateTime(
        day.year,
        day.month,
        day.day + 1,
      ).millisecondsSinceEpoch;
      days[day] = items
          .where(
            (event) =>
                event['start'] < end &&
                event['end'] > day.millisecondsSinceEpoch,
          )
          .toList();
    }
    final modes = {
      'Compact': Icons.calendar_view_month,
      'Stacked': Icons.view_agenda_outlined,
      'Details': Icons.calendar_month,
      'List': Icons.list,
    };
    return ListView(
      padding: const EdgeInsets.only(bottom: 88),
      children: [
        panel(
          Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: InkWell(
                      onTap: pickDay,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 5,
                          vertical: 10,
                        ),
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            labels.formatMonthYear(date),
                            style: const TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  TextButton(
                    style: TextButton.styleFrom(
                      backgroundColor: tint,
                      minimumSize: const Size(56, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                    ),
                    onPressed: () => select(dayOf(DateTime.now())),
                    child: const ActionLabel('Today'),
                  ),
                  IconButton(
                    tooltip: 'Previous month',
                    color: accent,
                    onPressed: () => select(month(-1)),
                    icon: const Icon(Icons.chevron_left),
                  ),
                  IconButton(
                    tooltip: 'Next month',
                    color: accent,
                    onPressed: () => select(month(1)),
                    icon: const Icon(Icons.chevron_right),
                  ),
                  PopupMenuButton<String>(
                    tooltip: 'Calendar view',
                    icon: Icon(modes[mode], color: accent),
                    initialValue: mode,
                    onSelected: (value) => setState(() => mode = value),
                    itemBuilder: (_) => [
                      for (final option in modes.entries)
                        PopupMenuItem(
                          value: option.key,
                          child: Row(
                            spacing: 10,
                            children: [
                              Icon(option.value),
                              Text(option.key),
                              if (mode == option.key)
                                Icon(Icons.check, color: accent),
                            ],
                          ),
                        ),
                    ],
                  ),
                ],
              ),
              if (mode != 'List') ...[
                SizedBox(
                  height: 32,
                  child: Row(
                    children: [
                      for (var i = 0; i < 7; i++)
                        Expanded(
                          child: Center(
                            child: Text(
                              labels.narrowWeekdays[(first + i) % 7],
                              style: TextStyle(
                                fontSize: 12,
                                color: muted,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                for (var week = 0; week < (days.length + offset); week += 7)
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (var i = 0; i < 7; i++)
                        Expanded(child: buildDay(days, week + i - offset + 1)),
                    ],
                  ),
              ],
            ],
          ),
        ),
        if (!writable)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Text(
              'No writable calendar. Enable a calendar account and refresh.',
              style: TextStyle(color: muted),
            ),
          ),
        if (mode == 'List' && items.isEmpty) empty(),
        for (final entry in days.entries)
          if (mode == 'List' ? entry.value.isNotEmpty : entry.key == date) ...[
            Padding(
              padding: const EdgeInsets.only(top: 18, bottom: 10),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      labels.formatMediumDate(entry.key),
                      style: const TextStyle(
                        fontSize: 19,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Text(
                    entry.value.length == 1
                        ? '1 event'
                        : '${entry.value.length} events',
                    style: TextStyle(fontSize: 13, color: muted),
                  ),
                ],
              ),
            ),
            if (entry.value.isEmpty) empty(),
            for (final event in entry.value)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: agendaItem(event),
              ),
          ],
      ],
    );
  }

  Widget empty() => panel(
    Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        spacing: 10,
        children: [
          Icon(Icons.calendar_month_outlined, size: 28, color: accent),
          Text('No events scheduled', style: TextStyle(color: muted)),
          const Text('Choose another date or add an event.', textAlign: TextAlign.center),
        ],
      ),
    ),
  );
}

class EventEditor extends StatefulWidget {
  const EventEditor({
    super.key,
    required this.event,
    required this.date,
    required this.sources,
  });
  final RecordData event;
  final DateTime date;
  final List<RecordData> sources;
  @override
  State<EventEditor> createState() => _EventEditorState();
}

class _EventEditorState extends State<EventEditor> {
  late String title = widget.event['title'] ?? '';
  late String location = widget.event['location'] ?? '';
  late String source = widget.event['source'] ?? widget.sources.first['id'];
  late bool allDay = widget.event['allDay'] ?? false;
  late DateTime start = widget.event.isEmpty
      ? widget.date.add(const Duration(hours: 9))
      : fromMs(widget.event['start']);
  late DateTime end = widget.event.isEmpty
      ? start.add(const Duration(hours: 1))
      : fromMs(widget.event['end']);

  Widget picker(String label, DateTime value, ValueChanged<DateTime> change) {
    final labels = MaterialLocalizations.of(context);
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(label),
        TextButton(
          onPressed: () async {
            final day = await showDatePicker(
              context: context,
              initialDate: value,
              firstDate: DateTime(1),
              lastDate: DateTime(9999),
            );
            if (mounted && day != null) {
              setState(
                () => change(
                  DateTime(
                    day.year,
                    day.month,
                    day.day,
                    value.hour,
                    value.minute,
                  ),
                ),
              );
            }
          },
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: 6,
            children: [
              const Icon(Icons.calendar_month_outlined, size: 18),
              Text(labels.formatCompactDate(value)),
            ],
          ),
        ),
        if (!allDay)
          TextButton(
            onPressed: () async {
              final time = await showTimePicker(
                context: context,
                initialTime: TimeOfDay.fromDateTime(value),
              );
              if (mounted && time != null) {
                setState(
                  () => change(
                    DateTime(
                      value.year,
                      value.month,
                      value.day,
                      time.hour,
                      time.minute,
                    ),
                  ),
                );
              }
            },
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: 6,
              children: [
                const Icon(Icons.schedule, size: 18),
                Text(labels.formatTimeOfDay(TimeOfDay.fromDateTime(value))),
              ],
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final from = allDay ? dayOf(start) : start;
    final until = allDay ? dayOf(end) : end;
    return AlertDialog(
      title: Text(widget.event.isEmpty ? 'Add event' : 'Edit event'),
      scrollable: true,
      content: Column(
        mainAxisSize: MainAxisSize.min,
        spacing: 10,
        children: [
          TextFormField(
            initialValue: title,
            decoration: const InputDecoration(labelText: 'Title'),
            onChanged: (v) => setState(() => title = v),
          ),
          TextFormField(
            initialValue: location,
            decoration: const InputDecoration(labelText: 'Location'),
            onChanged: (v) => location = v,
          ),
          if (widget.event.isEmpty)
            DropdownButtonFormField<String>(
              initialValue: source,
              isExpanded: true,
              items: [
                for (final row in widget.sources)
                  DropdownMenuItem<String>(
                    value: row['id'],
                    child: Text(row['name']),
                  ),
              ],
              onChanged: (v) => source = v!,
            ),
          SwitchListTile(
            title: const Text('All day'),
            value: allDay,
            onChanged: (v) => setState(() {
              allDay = v;
              if (v && dayOf(start) == dayOf(end)) {
                end = DateTime(
                  start.year,
                  start.month,
                  start.day + 1,
                  end.hour,
                  end.minute,
                );
              }
            }),
          ),
          picker('Starts', start, (v) => start = v),
          picker(allDay ? 'Ends (exclusive)' : 'Ends', end, (v) => end = v),
          if (!until.isAfter(from)) const Text('End must follow start.'),
        ],
      ),
      actions: [
        if (widget.event.isNotEmpty)
          TextButton(
            onPressed: () => Navigator.pop(context, <String, dynamic>{}),
            child: ActionLabel(
              'Delete',
              color: Theme.of(context).colorScheme.error,
            ),
          ),
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const ActionLabel('Cancel'),
        ),
        FilledButton(
          onPressed: title.trim().isEmpty || !until.isAfter(from)
              ? null
              : () => Navigator.pop(context, <String, dynamic>{
                  ...widget.event,
                  'title': title.trim(),
                  'location': location,
                  'source': source,
                  'allDay': allDay,
                  'start': from.millisecondsSinceEpoch,
                  'end': until.millisecondsSinceEpoch,
                }),
          child: const ActionLabel('Save'),
        ),
      ],
    );
  }
}
