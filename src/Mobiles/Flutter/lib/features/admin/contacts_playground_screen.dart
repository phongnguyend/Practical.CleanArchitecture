import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/action_label.dart';

import 'device_screen.dart';

class ContactsPlaygroundScreen extends StatefulWidget {
  const ContactsPlaygroundScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  State<ContactsPlaygroundScreen> createState() => _ContactsPlaygroundScreenState();
}

class _ContactsPlaygroundScreenState extends DeviceScreen<ContactsPlaygroundScreen> {
  @override
  String get title => 'Contacts';
  @override
  VoidCallback get back => widget.onBack;
  @override
  String get addLabel => 'Add contact';
  @override
  void add() => send('create');

  String filter = 'All';
  String search = '';
  String digits(String value) => value.replaceAll(RegExp(r'\D'), '');
  List<String> fields(RecordData person, String name) =>
      (person[name] as List).cast<String>();

  Future<void> details(RecordData person) async {
    final action = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(person['name']),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(person['company'] ?? ''),
              for (final number in fields(person, 'phones')) ...[
                Text(number),
                Wrap(
                  children: [
                    TextButton(
                      onPressed: () => send('call', {'value': number}),
                      child: const ActionLabel('Call'),
                    ),
                    TextButton(
                      onPressed: () => send('message', {'value': number}),
                      child: const ActionLabel('Message'),
                    ),
                  ],
                ),
              ],
              for (final email in fields(person, 'emails'))
                TextButton(
                  onPressed: () => send('email', {'value': email}),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    spacing: 8,
                    children: [
                      const Icon(Icons.mail_outline, size: 18),
                      Flexible(child: Text(email)),
                    ],
                  ),
                ),
              TextButton(
                onPressed: () => Navigator.pop(ctx, 'view'),
                child: const ActionLabel('Open in Contacts'),
              ),
              TextButton(
                onPressed: () => Navigator.pop(ctx, 'delete'),
                child: ActionLabel(
                  'Delete',
                  color: Theme.of(ctx).colorScheme.error,
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const ActionLabel('Close'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, 'edit'),
            child: const ActionLabel('Edit'),
          ),
        ],
      ),
    );
    if (!mounted || action == null) {
      return;
    }
    if (action == 'delete') {
      await delete(person);
    } else {
      await send(action, person);
    }
  }

  @override
  Widget content() {
    final number = digits(search);
    final people = rows('items').where((person) {
      final phones = fields(person, 'phones');
      final emails = fields(person, 'emails');
      return (filter != 'Phone' || phones.isNotEmpty) &&
          (filter != 'Email' || emails.isNotEmpty) &&
          ([
                person['name'],
                person['company'],
                ...phones,
                ...emails,
              ].join(' ').toLowerCase().contains(search) ||
              number.isNotEmpty &&
                  phones.any((p) => digits(p).contains(number)));
    }).toList();
    const filters = {
      'All': Icons.people_outline,
      'Phone': Icons.phone_outlined,
      'Email': Icons.mail_outline,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        TextField(
          decoration: InputDecoration(
            hintText: 'Search name, phone or email',
            filled: true,
            fillColor: surface,
            enabledBorder: OutlineInputBorder(
              borderSide: const BorderSide(color: Color(0x607c8ca8)),
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          onChanged: (value) =>
              setState(() => search = value.trim().toLowerCase()),
        ),
        Row(
          spacing: 8,
          children: [
            for (final entry in filters.entries)
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(0, 44),
                    padding: EdgeInsets.zero,
                    backgroundColor: filter == entry.key
                        ? const Color(0xff4f46e5)
                        : surface,
                    foregroundColor: filter == entry.key
                        ? Colors.white
                        : Theme.of(context).colorScheme.onSurface,
                    side: const BorderSide(color: Color(0x407c8ca8)),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  icon: Icon(entry.value, size: 17),
                  label: Text(entry.key),
                  onPressed: () => setState(() => filter = entry.key),
                ),
              ),
          ],
        ),
        Text(
          rows('items').isEmpty
              ? 'No contacts yet.'
              : people.isEmpty
              ? 'No matching contacts. Try a different search or filter.'
              : people.length == 1
              ? '1 contact'
              : '${people.length} contacts',
          style: TextStyle(color: muted),
        ),
        Expanded(
          child: ListView.separated(
            padding: const EdgeInsets.only(bottom: 88),
            itemCount: people.length,
            separatorBuilder: (_, _) => const SizedBox(height: 1),
            itemBuilder: (ctx, i) {
              final person = people[i];
              final String name = person['name'];
              return Material(
                color: surface,
                child: ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                  leading: CircleAvatar(
                    radius: 22,
                    backgroundColor: tint,
                    foregroundColor: dark
                        ? const Color(0xffb6b5ff)
                        : const Color(0xff4338ca),
                    child: Text(
                      name.isEmpty ? '?' : name.characters.first.toUpperCase(),
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                  title: Text(
                    name,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  subtitle: Text(
                    [
                      ...fields(person, 'phones'),
                      ...fields(person, 'emails'),
                      person['company'] ?? '',
                    ].first,
                    style: TextStyle(color: muted),
                  ),
                  trailing: Icon(Icons.chevron_right, color: muted),
                  onTap: () => details(person),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}
