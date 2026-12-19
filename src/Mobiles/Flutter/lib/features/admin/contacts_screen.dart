import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/floating_create_button.dart';
import '../../shared/widgets/screen_header.dart';

class ContactsScreen extends StatefulWidget {
  const ContactsScreen({super.key, required this.onBack});
  final VoidCallback onBack;

  @override
  State<ContactsScreen> createState() => _ContactsScreenState();
}

class _ContactsScreenState extends State<ContactsScreen> {
  static const viewType = 'classifiedads/contacts';
  MethodChannel? callbacks;

  bool writable = false;

  Future<void> attach(int id) async {
    callbacks?.setMethodCallHandler(null);
    final channel = MethodChannel('$viewType/$id');
    callbacks = channel;
    channel.setMethodCallHandler((call) async {
      if (mounted && callbacks == channel && call.method == 'availability') {
        setState(() => writable = call.arguments == true);
      }
    });
    final available = await channel.invokeMethod<bool>('canAdd');
    if (mounted && callbacks == channel) {
      setState(() => writable = available == true);
    }
  }

  @override
  void dispose() {
    callbacks?.setMethodCallHandler(null);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          widget.onBack();
        }
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: ScreenBack(
              label: 'Back to Playgrounds',
              go: widget.onBack,
              child: Column(
                spacing: 12,
                children: [
                  ScreenHeader(
                    'Contacts',
                    onRefresh: () => callbacks?.invokeMethod<void>('refresh'),
                  ),
                  Expanded(
                    child: defaultTargetPlatform == TargetPlatform.iOS
                        ? UiKitView(
                            key: ValueKey(dark),
                            viewType: viewType,
                            creationParams: dark,
                            creationParamsCodec: const StandardMessageCodec(),
                            onPlatformViewCreated: attach,
                          )
                        : AndroidView(
                            key: ValueKey(dark),
                            viewType: viewType,
                            creationParams: dark,
                            creationParamsCodec: const StandardMessageCodec(),
                            onPlatformViewCreated: attach,
                          ),
                  ),
                ],
              ),
            ),
          ),
          if (writable)
            Positioned(
              right: 16,
              bottom: 16,
              child: FloatingCreateButton(
                label: 'Add contact',
                onPressed: () => callbacks?.invokeMethod<void>('add'),
              ),
            ),
        ],
      ),
    );
  }
}
