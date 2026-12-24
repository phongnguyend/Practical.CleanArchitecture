import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:classified_ads_mobile/core/services/app_services.dart';
import 'package:classified_ads_mobile/features/admin/admin_screen.dart';
import 'package:classified_ads_mobile/features/admin/diagnostics_screen.dart';
import 'package:classified_ads_mobile/features/notifications/refresh_status.dart';
import 'package:classified_ads_mobile/features/admin/notification_playground.dart';

class PlaygroundServices extends AppServices {
  Map<String, dynamic>? queued;
  String? queuedPath;

  @override
  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    Future<void>? abortTrigger,
  }) async {
    if (method == 'POST') {
      queued = body;
      queuedPath = path;
      return {'id': 'queued-id'};
    }
    return {'provider': 'Fake', 'deviceCount': 0, 'items': []};
  }
}

class DiagnosticServices extends PlaygroundServices {
  @override
  bool get hasRefreshToken => true;

  @override
  DateTime? tokenTime(String key, String claim) {
    if (key == 'refreshToken') {
      return null;
    }
    final now = DateTime.now().toUtc();
    return claim == 'iat'
        ? now.subtract(const Duration(minutes: 5, seconds: 30))
        : now.add(const Duration(hours: 2, minutes: 30));
  }
}

void main() {
  testWidgets('Diagnostics shows token dates and supports reauthentication', (
    tester,
  ) async {
    var requested = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: DiagnosticsScreen(
              services: DiagnosticServices(),
              onReauthenticate: () => requested = true,
              refresh: const RefreshStatus(),
              signalRStatus: () => 'Connected',
            ),
          ),
        ),
      ),
    );
    expect(find.text('5 minutes ago'), findsOneWidget);
    expect(find.text('in 2 hours'), findsOneWidget);
    expect(find.text('Refresh token status'), findsOneWidget);
    expect(find.text('Available'), findsOneWidget);
    expect(find.text('Unknown'), findsNWidgets(2));
    await tester.ensureVisible(find.text('Reauthenticate'));
    await tester.tap(find.text('Reauthenticate'));
    expect(requested, isTrue);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('Diagnostics replaces the previous finish time while refreshing', (
    tester,
  ) async {
    Future<void> show(RefreshStatus refresh) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: DiagnosticsScreen(
                refresh: refresh,
                signalRStatus: () => 'Connected',
              ),
            ),
          ),
        ),
      );
    }

    final first = RefreshStatus.start().finish(success: true);
    await show(first);
    expect(find.text('Refreshed'), findsOneWidget);
    expect(find.text('Not issued'), findsOneWidget);
    expect(find.text('Refresh token issued'), findsNothing);
    expect(find.text('SignalR'), findsOneWidget);
    expect(find.text('Connected'), findsOneWidget);
    expect(find.textContaining(' ago'), findsNWidgets(2));
    await tester.tap(find.textContaining(' ago').first);
    await tester.pump();
    expect(find.textContaining(' UTC'), findsNWidgets(2));
    final next = RefreshStatus.start();
    await show(next);
    expect(find.text('Refreshing'), findsOneWidget);
    expect(find.text('-'), findsOneWidget);
    await show(next.finish(success: false));
    expect(find.text('Failed'), findsOneWidget);
    expect(find.text('Refreshed'), findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('Admin and playgrounds navigate through separate button lists', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(360, 400));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: AdminScreen(services: PlaygroundServices()),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Web Push'), findsNothing);
    await tester.tap(find.text('Diagnostics'));
    await tester.pumpAndSettle();
    expect(find.text('Last refresh status'), findsOneWidget);
    expect(find.text('Waiting'), findsOneWidget);
    expect(find.text('Disconnected'), findsOneWidget);
    await tester.tap(find.byTooltip('Back to Admin'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Playgrounds'));
    await tester.pumpAndSettle();
    expect(find.text('Web Push'), findsNothing);
    await tester.tap(find.text('Notifications'));
    await tester.pumpAndSettle();
    expect(find.text('Crashlytics'), findsNothing);
    for (final channel in ['Mobile Push', 'Web Push', 'In-App', 'Email', 'SMS']) {
      await tester.ensureVisible(find.text(channel));
      await tester.tap(find.text(channel));
      await tester.pumpAndSettle();
      final action = channel == 'In-App' ? 'Create notification' : 'Queue message';
      expect(find.text(action), findsOneWidget);
      expect(find.byTooltip('Back to Admin'), findsNothing);
      await tester.tap(find.byTooltip('Back to Notifications'));
      await tester.pumpAndSettle();
      expect(find.text('Queue message'), findsNothing);
    }
    await tester.tap(find.byTooltip('Back to Playgrounds'));
    await tester.pumpAndSettle();
    final crashlytics = find.text('Crashlytics');
    await tester.ensureVisible(crashlytics);
    await tester.tap(crashlytics);
    await tester.pumpAndSettle();
    expect(
      find.text('Crashlytics is not enabled for this build.'),
      findsOneWidget,
    );
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, 'Record non-fatal test report'),
          )
          .onPressed,
      isNull,
    );
    expect(
      tester
          .widget<OutlinedButton>(
            find.widgetWithText(OutlinedButton, 'Trigger test crash'),
          )
          .onPressed,
      isNull,
    );
    expect(find.text('Queue message'), findsNothing);
    await tester.tap(find.byTooltip('Back to Playgrounds'));
    await tester.pumpAndSettle();
    final sentry = find.text('Sentry');
    await tester.ensureVisible(sentry);
    await tester.tap(sentry);
    await tester.pumpAndSettle();
    expect(find.byTooltip('Back to Playgrounds').hitTestable(), findsOneWidget);
    expect(find.text('Sentry is not enabled for this build.'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, 'Record non-fatal test event'),
          )
          .onPressed,
      isNull,
    );
    expect(
      tester
          .widget<OutlinedButton>(
            find.widgetWithText(OutlinedButton, 'Trigger test crash'),
          )
          .onPressed,
      isNull,
    );
    expect(find.text('Queue message'), findsNothing);
    await tester.tap(find.byTooltip('Back to Playgrounds'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Back to Admin'));
    await tester.pumpAndSettle();
    expect(find.text('Playgrounds'), findsOneWidget);
    expect(find.text('Web Push'), findsNothing);
  });

  for (final channel in ['email', 'sms']) {
    testWidgets('$channel validates and queues trimmed fields', (tester) async {
      final services = PlaygroundServices();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: NotificationPlayground(
                services: services,
                channel: channel,
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Queue message'));
      await tester.tap(find.text('Queue message'));
      await tester.pumpAndSettle();
      expect(find.text('Complete all required fields.'), findsOneWidget);
      expect(services.queued, isNull);
      final fields = find.byType(TextField);
      if (channel == 'email') {
        await tester.enterText(fields.at(0), ' from@example.com ');
        await tester.enterText(fields.at(1), ' to@example.com ');
        await tester.enterText(fields.at(2), ' Subject ');
        await tester.enterText(fields.at(3), ' Message ');
      } else {
        await tester.enterText(fields.at(0), ' +15551234567 ');
        await tester.enterText(fields.at(1), ' Message ');
      }
      await tester.ensureVisible(find.text('Queue message'));
      await tester.tap(find.text('Queue message'));
      await tester.pumpAndSettle();
      expect(services.queued?['body'], 'Message');
      expect(
        services.queued?['recipient'],
        channel == 'email' ? 'to@example.com' : '+15551234567',
      );
      expect(find.text('Message queued successfully.'), findsOneWidget);
    });
  }
  for (final channel in ['Mobile Push', 'Web Push', 'In-App']) {
    final inApp = channel == 'In-App';
    final action = inApp ? 'Create notification' : 'Queue message';
    testWidgets(
      '$channel validates and saves a message for the current account',
      (tester) async {
        final services = PlaygroundServices();
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: AdminScreen(services: services),
              ),
            ),
          ),
        );
        await tester.tap(find.text('Playgrounds'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Notifications'));
        await tester.pumpAndSettle();
        await tester.tap(find.text(channel));
        await tester.pumpAndSettle();
        await tester.ensureVisible(find.text(action));
        await tester.tap(find.text(action));
        await tester.pumpAndSettle();
        expect(find.text('Title and message are required.'), findsOneWidget);
        expect(services.queued, isNull);
        await tester.enterText(find.byType(TextField).at(0), ' Update ');
        await tester.enterText(find.byType(TextField).at(1), ' Details ');
        await tester.ensureVisible(find.text(action));
        await tester.tap(find.text(action));
        await tester.pumpAndSettle();
        expect(
          services.queuedPath,
          inApp
              ? 'notifications/playgrounds/inapp'
              : channel == 'Web Push'
              ? 'notifications/playgrounds/webpush'
              : 'notifications/playground',
        );
        expect(services.queued, {'title': 'Update', 'body': 'Details'});
        expect(
          find.text(
            inApp ? 'Notification created.' : 'Message queued successfully.',
          ),
          findsOneWidget,
        );
      },
    );
  }
}
