import 'dart:async';
import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../shared/widgets/home_button.dart';
import '../../shared/widgets/screen_header.dart';

class MediaPlaygroundScreen extends StatefulWidget {
  const MediaPlaygroundScreen({super.key});

  @override
  State<MediaPlaygroundScreen> createState() => _MediaPlaygroundScreenState();
}

class _MediaPlaygroundScreenState extends State<MediaPlaygroundScreen> {
  static const _channel = MethodChannel('classifiedads/media');
  final _strokes = <List<List<double>>>[];
  String _state = 'idle';
  Timer? _poll;
  int _request = 0;

  Future<void> _run(String command) async {
    final request = ++_request;
    _poll?.cancel();
    final state = await _channel.invokeMethod<String>('open', command);
    if (!mounted || request != _request) {
      return;
    }
    setState(() => _state = state ?? 'idle');
    if (_state == 'waiting' || _state == 'recording') {
      _poll = Timer(const Duration(milliseconds: 400), () => _run('status'));
    }
  }

  @override
  void dispose() {
    _poll?.cancel();
    unawaited(_channel.invokeMethod<String>('open', 'reset'));
    super.dispose();
  }

  Widget _action(String label, String command) =>
      HomeButton(label: label, onPressed: () => _run(command));

  Widget _pair(Widget left, Widget right) => Row(
    spacing: 12,
    children: [
      Expanded(child: left),
      Expanded(child: right),
    ],
  );

  Widget _tool(String label, String command) {
    final colors = Theme.of(context).colorScheme;
    final icon = switch (command) {
      'signature' => 'edit',
      'screen' => 'share_screen',
      _ => command,
    };
    return TextButton(
      style: TextButton.styleFrom(
        minimumSize: const Size(0, 100),
        foregroundColor: colors.onSurface,
        backgroundColor: colors.primary.withValues(alpha: 0.09),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      onPressed: () {
        if (command == 'signature') {
          setState(() {
            _strokes.clear();
            _state = command;
          });
        } else {
          _run(command);
        }
      },
      child: Column(
        mainAxisSize: MainAxisSize.min,
        spacing: 10,
        children: [
          Image.asset(
            'assets/icons/action_$icon.png',
            width: 26,
            height: 26,
            color: colors.primary,
            excludeFromSemantics: true,
          ),
          Text(label, textAlign: TextAlign.center),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        ScreenHeader('Media'),
        if (_state == 'idle') ...[
          const Text(
            'Capture and preview on this device. Choose what to share.',
          ),
          _pair(_tool('Take picture', 'photo'), _tool('Record voice', 'voice')),
          _pair(
            _tool('Record video', 'video'),
            _tool('Record screen', 'screen'),
          ),
          _pair(_tool('Scan QR', 'qr'), _tool('Draw signature', 'signature')),
        ] else if (_state == 'signature') ...[
          const Text('Sign inside the box with your finger.'),
          AspectRatio(
            aspectRatio: 2,
            child: LayoutBuilder(
              builder: (_, box) {
                List<double> point(Offset p) => [
                  p.dx / box.maxWidth,
                  p.dy / box.maxHeight,
                ];
                return GestureDetector(
                  onPanStart: (e) =>
                      setState(() => _strokes.add([point(e.localPosition)])),
                  onPanUpdate: (e) =>
                      setState(() => _strokes.last.add(point(e.localPosition))),
                  child: CustomPaint(painter: _Ink(_strokes)),
                );
              },
            ),
          ),
          _pair(
            HomeButton(
              label: 'Undo',
              onPressed: () {
                if (_strokes.isNotEmpty) {
                  setState(() => _strokes.removeLast());
                }
              },
            ),
            HomeButton(
              label: 'Clear',
              onPressed: () => setState(_strokes.clear),
            ),
          ),
          HomeButton(
            label: 'Preview',
            onPressed: () {
              if (_strokes.isNotEmpty) {
                _run('signature:${jsonEncode(_strokes)}');
              }
            },
          ),
        ] else if (_state == 'recording') ...[
          const Text('Recording locally'),
          _action('Stop recording', 'stop'),
        ] else if (_state == 'waiting')
          const Text('Waiting for capture...')
        else if (_state == 'ready') ...[
          const Text('Capture ready'),
          _action('Preview', 'preview'),
          _action('Share', 'share'),
        ] else
          Text(_state.substring(_state.indexOf(':') + 1)),
        if (_state != 'idle' && _state != 'recording')
          _action('Back to Media', 'reset'),
      ],
    );
  }
}

class _Ink extends CustomPainter {
  _Ink(this.lines);

  final List<List<List<double>>> lines;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xffffffff),
    );
    final pen = Paint()
      ..color = const Color(0xff162951)
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    Offset point(List<double> p) =>
        Offset(p[0] * size.width, p[1] * size.height);
    for (final stroke in lines) {
      for (var i = 1; i < stroke.length; i++) {
        canvas.drawLine(point(stroke[i - 1]), point(stroke[i]), pen);
      }
    }
  }

  @override
  bool shouldRepaint(_Ink oldDelegate) => true;
}
