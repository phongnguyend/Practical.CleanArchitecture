import 'screen_header.dart';
import 'floating_create_button.dart';
import 'action_group.dart';
import 'pagination.dart';
import 'action_label.dart';
import '../models/repository.dart';

import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:file_picker/file_picker.dart';

import '../models/record.dart';
import 'dialog_shell.dart';
import 'json_tree.dart';
import 'app_theme.dart';

typedef Operation = Future<void> Function(Future<void> Function());

class RecordPage<T> extends StatefulWidget {
  const RecordPage({
    super.key,
    required this.title,
    required this.repository,
    required this.empty,
    required this.copy,
    required this.id,
    required this.label,
    required this.searchText,
    required this.serialize,
    required this.validate,
    required this.form,
    required this.summary,
    required this.details,
    this.history,
    this.historyBody,
    this.toolbar,
    this.actions,
    this.createTitle = 'Add new',
    this.primaryAction,
    this.showSummary = true,
    this.leading,
  });
  final String title, createTitle;
  final Widget Function(T, bool)? primaryAction;
  final bool showSummary;
  final Widget? leading;
  final RecordRepository<T> repository;
  final T Function() empty;
  final T Function(T) copy;
  final String Function(T) id, label, searchText;
  final Json Function(T) serialize;
  final String? Function(T) validate;
  final Widget Function(
    T,
    VoidCallback,
    PlatformFile?,
    ValueChanged<PlatformFile?>,
    bool,
  )
  form;
  final Widget Function(T) summary, details;
  final Future<List<dynamic>> Function(String)? history;
  final Widget Function(Json)? historyBody;
  final List<Widget> Function(Operation, Future<void> Function())? toolbar;
  final List<Widget> Function(T, Operation)? actions;
  @override
  State<RecordPage<T>> createState() => _RecordPageState<T>();
}

class _RecordPageState<T> extends State<RecordPage<T>> {
  List<T> rows = [];
  String search = '', error = '';
  int page = 1;
  bool busy = true;
  int generation = 0;
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    generation++;
    super.dispose();
  }

  Future<void> load() async {
    final ticket = ++generation;
    try {
      final result = await widget.repository.list();
      if (mounted && ticket == generation) setState(() => rows = result);
    } catch (e) {
      if (mounted && ticket == generation) setState(() => error = e.toString());
    } finally {
      if (mounted && ticket == generation) setState(() => busy = false);
    }
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await action();
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void message(String text) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
    }
  }

  Future<void> edit(T value) async {
    final saved = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (context) => EntityEditor<T>(
        title: '${widget.id(value).isEmpty ? 'Add' : 'Edit'} ${widget.title}',
        value: widget.copy(value),
        serialize: widget.serialize,
        validate: widget.validate,
        form: widget.form,
        save: widget.repository.save,
      ),
    );
    if (saved == true) {
      await load();
      message('Saved successfully');
    }
  }

  Future<void> details(T value) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => DialogShell(
        title: 'Details',
        body: widget.details(value),
        footer: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const ActionLabel('Back'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const ActionLabel('Edit'),
          ),
        ],
      ),
    );
    if (result == true && mounted) await edit(value);
  }

  Future<void> history(T value) async {
    final entries = await widget.history!(widget.id(value));
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (context) => DialogShell(
        title: 'Audit history',
        body: Column(
          children: [
            if (entries.isEmpty) const Text('No audit entries.'),
            for (final item in entries)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${item['createdDateTime']} · ${item['userName']} · ${_formatAuditAction(item['action']?.toString())}',
                      ),
                      if (widget.historyBody != null)
                        widget.historyBody!(Json.from(item)),
                      JsonViewer(value: auditSnapshot(Json.from(item))),
                    ],
                  ),
                ),
              ),
          ],
        ),
        footer: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const ActionLabel('Back'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = rows
        .where(
          (row) => widget
              .searchText(row)
              .toLowerCase()
              .contains(search.toLowerCase()),
        )
        .toList();
    return Stack(
      fit: StackFit.expand,
      children: [
        SingleChildScrollView(
          padding: MediaQuery.paddingOf(context) + const EdgeInsets.fromLTRB(16, 16, 16, 88),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 12,
            children: [
              ScreenHeader(
                widget.title,
                leading: widget.leading,
                busy: busy,
                onRefresh: () => run(load),
              ),
              if (widget.toolbar != null)
                ActionGroup(children: widget.toolbar!(run, load)),
              TextField(
                decoration: const InputDecoration(
                  labelText: 'Search current records',
                ),
                onChanged: (value) => setState(() {
                  search = value;
                  page = 1;
                }),
              ),
              if (busy) const LinearProgressIndicator(),
              if (error.isNotEmpty)
                Text(
                  error,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              if (filtered.isEmpty && !busy) const Text('No records found.'),
              for (final value in filtered.skip((page - 1) * 20).take(20))
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 12,
                      children: [
                        Text(
                          widget.label(value),
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        if (widget.showSummary) widget.summary(value),
                        if (widget.primaryAction != null)
                          SizedBox(
                            width: double.infinity,
                            child: widget.primaryAction!(value, busy),
                          ),
                        ActionGroup(
                          children: [
                            if (widget.primaryAction == null)
                              TextButton(
                                onPressed: busy
                                    ? null
                                    : () => run(
                                        () async => details(
                                          await widget.repository.get(
                                            widget.id(value),
                                          ),
                                        ),
                                      ),
                                child: const ActionLabel('View'),
                              ),
                            TextButton(
                              onPressed: busy
                                  ? null
                                  : () => run(
                                      () async => edit(
                                        await widget.repository.get(
                                          widget.id(value),
                                        ),
                                      ),
                                    ),
                              child: const ActionLabel('Edit'),
                            ),
                            TextButton(
                              style: dangerButtonStyle(context),
                              onPressed: busy
                                  ? null
                                  : () async {
                                      final yes = await confirmAction(
                                        context,
                                        'Delete ${widget.label(value)}? This cannot be undone.',
                                        destructive: true,
                                      );
                                      if (yes) {
                                        await run(() async {
                                          await widget.repository.remove(
                                            widget.id(value),
                                          );
                                          await load();
                                          message('Deleted');
                                        });
                                      }
                                    },
                              child: const ActionLabel('Delete'),
                            ),
                            if (widget.history != null)
                              TextButton(
                                onPressed: busy
                                    ? null
                                    : () => run(() => history(value)),
                                child: const ActionLabel('History'),
                              ),
                          ],
                        ),
                        if (widget.actions != null) ...[
                          ...widget.actions!(value, run),
                        ],
                      ],
                    ),
                  ),
                ),
              Pagination(
                page: page,
                total: filtered.length,
                pageSize: 20,
                busy: busy,
                onPage: (value) => setState(() => page = value),
              ),
            ],
          ),
        ),
        Positioned(
          right: 16,
          bottom: MediaQuery.paddingOf(context).bottom + 16,
          child: FloatingCreateButton(
            label: widget.createTitle,
            onPressed: busy ? null : () => edit(widget.empty()),
          ),
        ),
      ],
    );
  }
}

Future<bool> confirmAction(
  BuildContext context,
  String title, {
  bool destructive = false,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(destructive ? 'Delete record' : 'Confirm action'),
        content: Text(title),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const ActionLabel('Cancel'),
          ),
          FilledButton(
            style: destructive ? dangerButtonStyle(context) : null,
            onPressed: () => Navigator.pop(context, true),
            child: const ActionLabel('Confirm'),
          ),
        ],
      ),
    ) ??
    false;

class EntityEditor<T> extends StatefulWidget {
  const EntityEditor({
    super.key,
    required this.title,
    required this.value,
    required this.serialize,
    required this.validate,
    required this.form,
    required this.save,
  });
  final String title;
  final T value;
  final Json Function(T) serialize;
  final String? Function(T) validate;
  final Widget Function(
    T,
    VoidCallback,
    PlatformFile?,
    ValueChanged<PlatformFile?>,
    bool,
  )
  form;
  final Future<void> Function(T, PlatformFile?) save;
  @override
  State<EntityEditor<T>> createState() => _EntityEditorState<T>();
}

class _EntityEditorState<T> extends State<EntityEditor<T>> {
  late final String original;
  @override
  void initState() {
    super.initState();
    original = jsonEncode(widget.serialize(widget.value));
  }

  PlatformFile? file;
  bool busy = false;
  String error = '';
  Future<void> close() async {
    if (busy) return;
    if (file == null &&
        original == jsonEncode(widget.serialize(widget.value))) {
      Navigator.pop(context);
      return;
    }
    if (await confirmAction(context, 'Discard unsaved changes?') && mounted) {
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) close();
    },
    child: DialogShell(
      title: widget.title,
      body: Column(
        children: [
          widget.form(
            widget.value,
            () => setState(() {}),
            file,
            (value) => setState(() => file = value),
            busy,
          ),
          if (error.isNotEmpty)
            Text(
              error,
              style: TextStyle(color: Theme.of(context).colorScheme.error),
            ),
          if (busy) const LinearProgressIndicator(),
        ],
      ),
      footer: [
        TextButton(
          onPressed: busy ? null : close,
          child: const ActionLabel('Cancel'),
        ),
        FilledButton(
          onPressed: busy
              ? null
              : () async {
                  final message = widget.validate(widget.value);
                  if (message != null) {
                    setState(() => error = message);
                    return;
                  }
                  setState(() {
                    busy = true;
                    error = '';
                  });
                  try {
                    await widget.save(widget.value, file);
                    if (context.mounted) Navigator.pop(context, true);
                  } catch (e) {
                    if (mounted) setState(() => error = e.toString());
                  } finally {
                    if (mounted) setState(() => busy = false);
                  }
                },
          child: const ActionLabel('Save'),
        ),
      ],
    ),
  );
}

String _formatAuditAction(String? action) {
  final label = action?.trim() ?? '';
  return label.isEmpty ? 'Event' : label.replaceAll('_', ' ');
}
