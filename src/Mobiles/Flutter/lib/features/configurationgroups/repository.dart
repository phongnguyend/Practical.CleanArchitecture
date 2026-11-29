import 'package:file_picker/file_picker.dart';

import '../../core/services/app_services.dart';
import '../../shared/models/repository.dart';
import 'model.dart';

class ConfigurationEntryRepository
    implements RecordRepository<ConfigurationEntry> {
  ConfigurationEntryRepository(this.api, this.groupId);
  final String groupId;
  final AppServices api;
  @override
  Future<List<ConfigurationEntry>> list() async =>
      (await api.api('configurationgroups/$groupId/entries') as List)
          .map(
            (json) =>
                ConfigurationEntry.fromJson(Map<String, dynamic>.from(json)),
          )
          .toList();
  @override
  Future<ConfigurationEntry> get(String id) async =>
      ConfigurationEntry.fromJson(
        Map<String, dynamic>.from(
          await api.api('configurationgroups/$groupId/entries/${Uri.encodeComponent(id)}'),
        ),
      );
  @override
  Future<void> remove(String id) async {
    await api.api(
      'configurationgroups/$groupId/entries/${Uri.encodeComponent(id)}',
      method: 'DELETE',
    );
  }

  @override
  Future<void> save(ConfigurationEntry value, PlatformFile? file) async {
    await api.api(
      'configurationgroups/$groupId/entries${value.id.isEmpty ? '' : '/${Uri.encodeComponent(value.id)}'}',
      method: value.id.isEmpty ? 'POST' : 'PUT',
      body: {...value.toPayload(), 'groupId': groupId},
    );
  }

  Future<void> importFile(PlatformFile file) async {
    await api.upload('configurationgroups/$groupId/entries/ImportExcel', file);
  }
}
