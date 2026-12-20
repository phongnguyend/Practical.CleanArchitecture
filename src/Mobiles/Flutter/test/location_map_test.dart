import 'dart:io';

import 'package:classified_ads_mobile/features/admin/location_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('Failed tiles share one DNS warning and retry the current view', (
    tester,
  ) async {
    var calls = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: LocationMap(
              '0,0',
              loadTile: (path) async {
                calls++;
                throw const SocketException(
                  'Failed host lookup: tile.openstreetmap.org',
                );
              },
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final firstAttempt = calls;
    expect(firstAttempt, greaterThan(1));
    expect(find.textContaining('Cannot resolve'), findsOneWidget);
    expect(find.text('Retry map'), findsOneWidget);
    await tester.tap(find.text('Retry map'));
    await tester.pumpAndSettle();
    expect(calls, firstAttempt * 2);
    expect(find.textContaining('Cannot resolve'), findsOneWidget);
    expect(find.text('Center: 0.000000, 0.000000'), findsOneWidget);
  });
  testWidgets(
    'Pan and pinch preserve the device fix across maximize and restore',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: LocationMap(
                '0,0',
                loadTile: (_) async {
                  throw const HttpException('Offline');
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Maximize map'));
      await tester.pumpAndSettle();
      final pin = find.byKey(const ValueKey('device-marker'));
      final start = tester.getCenter(pin);
      await tester.tapAt(start + const Offset(50, 25));
      await tester.pumpAndSettle();
      expect(tester.getCenter(pin), start);
      await tester.dragFrom(start, const Offset(80, 30));
      await tester.pumpAndSettle();
      expect(tester.getCenter(pin).dx, greaterThan(start.dx + 40));
      await tester.tap(find.byTooltip('Recenter'));
      await tester.pumpAndSettle();
      expect(tester.getCenter(pin), start);
      final first = await tester.startGesture(start - const Offset(25, 0));
      final second = await tester.startGesture(start + const Offset(25, 0));
      for (var distance = 35.0; distance <= 95; distance += 10) {
        await first.moveTo(start - Offset(distance, 0));
        await second.moveTo(start + Offset(distance, 0));
        await tester.pump();
      }
      await first.up();
      await second.up();
      await tester.pumpAndSettle();
      expect(find.text('Zoom 15'), findsNothing);
      await tester.tap(find.byTooltip('Restore map'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Maximize map'), findsOneWidget);
      expect(find.text('Zoom 15'), findsNothing);
    },
  );
}
