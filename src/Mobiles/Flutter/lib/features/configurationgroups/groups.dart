import 'package:material_ui/material_ui.dart';
import 'package:file_picker/file_picker.dart';

import '../../core/services/app_services.dart';
import '../../shared/models/repository.dart';
import '../../shared/widgets/record_page.dart';
import '../../shared/widgets/action_label.dart';

class ConfigurationGroup {
  String id;
  String name;
  ConfigurationGroup({this.id = '', this.name = ''});
  factory ConfigurationGroup.fromJson(dynamic json) => ConfigurationGroup(
    id: json['id'].toString(),
    name: json['name'].toString(),
  );
}

class GroupRepository implements RecordRepository<ConfigurationGroup> {
  final AppServices api;
  GroupRepository(this.api);
  static const path = 'configurationgroups';
  @override
  Future<List<ConfigurationGroup>> list() async =>
      (await api.api(path) as List).map(ConfigurationGroup.fromJson).toList();
  @override
  Future<ConfigurationGroup> get(String id) async =>
      ConfigurationGroup.fromJson(await api.api('$path/$id'));
  @override
  Future<void> save(ConfigurationGroup value, PlatformFile? file) async {
    await api.api(
      '$path${value.id.isEmpty ? '' : '/${value.id}'}',
      method: value.id.isEmpty ? 'POST' : 'PUT',
      body: {'name': value.name.trim()},
    );
  }

  @override
  Future<void> remove(String id) async {
    await api.api('$path/$id', method: 'DELETE');
  }
}

class ConfigurationGroups extends StatelessWidget {
  final AppServices services;
  final ValueChanged<ConfigurationGroup> open;
  const ConfigurationGroups({
    super.key,
    required this.services,
    required this.open,
  });
  @override
  Widget build(BuildContext context) => RecordPage<ConfigurationGroup>(
    title: 'Configuration Groups',
    createTitle: 'Add group',
    showSummary: false,
    repository: GroupRepository(services),
    empty: () => ConfigurationGroup(),
    copy: (value) => ConfigurationGroup(id: value.id, name: value.name),
    id: (value) => value.id,
    label: (value) => value.name,
    searchText: (value) => value.name,
    serialize: (value) => {'id': value.id, 'name': value.name},
    validate: (value) => value.name.trim().isEmpty
        ? 'Group name is required.'
        : value.name.trim().length > 200
        ? 'Group name must be at most 200 characters.'
        : null,
    form: (value, changed, file, pick, busy) => TextFormField(
      initialValue: value.name,
      enabled: !busy,
      maxLength: 200,
      decoration: const InputDecoration(labelText: 'Group name'),
      onChanged: (text) {
        value.name = text;
        changed();
      },
    ),
    summary: (value) => Text(value.name),
    details: (value) => Text(value.name),
    primaryAction: (value, busy) => FilledButton(
      onPressed: busy ? null : () => open(value),
      child: const ActionLabel('View entries'),
    ),
  );
}
