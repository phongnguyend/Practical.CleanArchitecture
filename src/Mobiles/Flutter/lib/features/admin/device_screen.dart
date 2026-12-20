import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/action_label.dart';

import '../../shared/widgets/floating_create_button.dart';
import '../../shared/widgets/screen_header.dart';

typedef RecordData = Map<String, dynamic>;

abstract class DeviceScreen<T extends StatefulWidget> extends State<T>
    with WidgetsBindingObserver {
  bool get dark => Theme.of(context).brightness == Brightness.dark;
  Color get surface => dark ? const Color(0xff1e293b) : Colors.white;
  Color get tint => dark ? const Color(0xff343459) : const Color(0xffeeedff);
  Color get muted => dark ? const Color(0xffbdc9dc) : const Color(0xff586a83);
  Color get accent => dark ? const Color(0xff8077f8) : const Color(0xff4f46e5);
  Widget panel(Widget child) => Container(
    decoration: BoxDecoration(
      color: surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0x407c8ca8)),
    ),
    padding: const EdgeInsets.all(8),
    child: child,
  );

  String get title;
  VoidCallback get back;
  String get addLabel;
  void add();
  Widget content();
  bool get writable => true;
  RecordData get query => {};
  RecordData data = {};
  List<RecordData> rows(String key) =>
      (data[key] as List? ?? []).cast<RecordData>();
  int version = 0;
  bool busy = false;
  bool error = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    reload();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      reload();
    }
  }

  Future<RecordData> execute(String action, RecordData args) async {
    final value = await MethodChannel(
      'classifiedads/${title.toLowerCase()}',
    ).invokeMethod<String>('execute', jsonEncode({...args, 'action': action}));
    return jsonDecode(value!) as RecordData;
  }

  Future<void> reload() async {
    final current = ++version;
    try {
      final result = await execute('load', query);
      if (mounted && current == version) {
        setState(() {
          data = result;
          error = false;
        });
      }
    } catch (_) {
      if (mounted && current == version) {
        setState(() => error = true);
      }
    }
  }

  Future<void> send(String action, [RecordData args = const {}]) async {
    if (busy) {
      return;
    }
    busy = true;
    try {
      final response = await execute(action, args);
      if (mounted &&
          (response['allowed'] == false ||
              ['save', 'delete', 'allow', 'create', 'edit'].contains(action))) {
        await reload();
      }
    } catch (_) {
      if (mounted) {
        setState(() => error = true);
      }
    } finally {
      busy = false;
    }
  }

  Future<void> delete(RecordData item) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Delete ${item['title'] ?? item['name']}?'),
        content: const Text('This also deletes it from your phone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const ActionLabel('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: ActionLabel(
              'Delete',
              color: Theme.of(ctx).colorScheme.error,
            ),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) {
      await send('delete', item);
    }
  }

  @override
  Widget build(BuildContext context) {
    final allowed = data['allowed'];
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          back();
        }
      },
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: ScreenBack(
          label: 'Back to Playgrounds',
          go: back,
          child: Column(
            spacing: 12,
            children: [
              ScreenHeader(title, onRefresh: reload),
              if (error)
                const Text(
                  'Could not complete the request. Check access and refresh.',
                ),
              if (allowed == null && !error) const LinearProgressIndicator(),
              if (allowed == false) ...[
                FilledButton(
                  onPressed: () => send('allow'),
                  child: title == 'Calendar'
                      ? const ActionLabel('Allow calendar access')
                      : const ActionLabel('Allow contacts access'),
                ),
                OutlinedButton(
                  onPressed: () => send('settings'),
                  child: const ActionLabel('Open settings'),
                ),
              ],
              if (allowed == true)
                Expanded(
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      content(),
                      if (writable)
                        Positioned(
                          right: 0,
                          bottom: 0,
                          child: FloatingCreateButton(
                            label: addLabel,
                            onPressed: add,
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
