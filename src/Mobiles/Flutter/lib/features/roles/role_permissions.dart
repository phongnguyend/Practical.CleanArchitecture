import 'package:material_ui/material_ui.dart';

import '../../core/services/app_services.dart';

class RolePermissions extends StatefulWidget {
  const RolePermissions({
    super.key,
    required this.services,
    required this.roleId,
  });
  final AppServices services;
  final String roleId;

  @override
  State<RolePermissions> createState() => _RolePermissionsState();
}

class _RolePermissionsState extends State<RolePermissions> {
  final groups = <String, Map<String, String>>{};
  final selected = <String>{};
  Set<String> original = {};
  String query = '';
  bool busy = false;
  String message = '';

  Future<void> request({bool save = false}) async {
    if (busy) {
      return;
    }
    setState(() {
      busy = true;
      message = '';
    });
    final path = 'roles/${widget.roleId}/permissions';
    try {
      if (save) {
        await widget.services.api(
          path,
          method: 'PUT',
          body: {
            'permissions': selected.toList(),
            'expectedPermissions': original.toList(),
          },
        );
        original = {...selected};
        message = 'Permissions saved.';
      } else {
        final data = await widget.services.api(path);
        groups.clear();
        for (final group in data['groups']) {
          final items = <String, String>{};
          for (final item in group['permissions']) {
            items[item['key']] = item['label'];
          }
          groups[group['name']] = items;
        }
        original = Set<String>.from(data['permissions']);
        selected
          ..clear()
          ..addAll(original);
      }
    } catch (_) {
      message = 'Check your access and reload permissions before trying again.';
    } finally {
      if (mounted) {
        setState(() => busy = false);
      }
    }
  }

  Widget checkbox(String label, Iterable<String> keys) {
    return CheckboxListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(label),
      controlAffinity: ListTileControlAffinity.leading,
      value: keys.every(selected.contains),
      onChanged: busy
          ? null
          : (value) {
              setState(() {
                if (value == true) {
                  selected.addAll(keys);
                } else {
                  selected.removeAll(keys);
                }
                message = '';
              });
            },
    );
  }

  @override
  Widget build(BuildContext context) {
    final dirty =
        original.length != selected.length || !original.containsAll(selected);
    final search = query.trim().toLowerCase();
    final matches = {
      for (final group in groups.entries)
        group.key: Map.fromEntries(
          group.value.entries.where(
            (item) =>
                '${group.key} ${item.value}'.toLowerCase().contains(search),
          ),
        ),
    }..removeWhere((_, items) => items.isEmpty);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Divider(),
        Text('Permissions', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: busy || dirty ? null : () => request(),
          icon: Icon(groups.isEmpty ? Icons.security : Icons.refresh),
          label: Text(
            groups.isEmpty ? 'Manage permissions' : 'Reload permissions',
          ),
        ),
        if (groups.isNotEmpty) ...[
          const SizedBox(height: 12),
          TextField(
            decoration: const InputDecoration(
              labelText: 'Filter permissions',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (value) => setState(() => query = value),
          ),
          if (matches.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('No matching permissions.'),
            ),
        ],
        for (final group in matches.entries) ...[
          const Divider(height: 28),
          Row(
            children: [
              Expanded(
                child: Text(
                  group.key,
                  style: Theme.of(context).textTheme.titleSmall,
                ),
              ),
              Text(
                '${groups[group.key]!.keys.where(selected.contains).length} / ${groups[group.key]!.length}',
                style: TextStyle(color: Theme.of(context).colorScheme.primary),
              ),
            ],
          ),
          checkbox(
            group.value.length == groups[group.key]!.length
                ? 'Select all'
                : 'Select matches',
            group.value.keys,
          ),
          for (final item in group.value.entries)
            checkbox(item.value, [item.key]),
        ],
        if (groups.isNotEmpty) ...[
          Text('${selected.length} selected'),
          const SizedBox(height: 12),
          if (dirty) ...[
            OutlinedButton.icon(
              icon: const Icon(Icons.undo),
              label: const Text('Discard changes'),
              onPressed: busy
                  ? null
                  : () {
                      setState(() {
                        selected
                          ..clear()
                          ..addAll(original);
                        message = '';
                      });
                    },
            ),
            const SizedBox(height: 8),
          ],
          FilledButton.icon(
            onPressed: busy || !dirty ? null : () => request(save: true),
            icon: const Icon(Icons.save),
            label: const Text('Save permissions'),
          ),
        ],
        if (busy) const LinearProgressIndicator(),
        if (message.isNotEmpty) Text(message),
      ],
    );
  }
}
