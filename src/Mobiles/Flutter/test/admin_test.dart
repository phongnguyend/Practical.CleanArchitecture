import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:classified_ads_mobile/core/services/app_services.dart';
import 'package:classified_ads_mobile/features/admin/admin_screen.dart';
import 'package:classified_ads_mobile/features/admin/notification_playgrounds.dart';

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

void main() {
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
    await tester.tap(find.text('Playgrounds'));
    await tester.pumpAndSettle();
    for (final channel in ['Mobile Push', 'Web Push', 'Email', 'SMS']) {
      await tester.ensureVisible(find.text(channel));
      await tester.tap(find.text(channel));
      await tester.pumpAndSettle();
      expect(find.text('Queue message'), findsOneWidget);
      expect(find.text('Back to Admin'), findsNothing);
      await tester.tap(find.text('Back to Playgrounds'));
      await tester.pumpAndSettle();
      expect(find.text('Queue message'), findsNothing);
    }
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
    await tester.tap(find.text('Back to Playgrounds'));
    await tester.pumpAndSettle();
    final sentry = find.text('Sentry');
    await tester.ensureVisible(sentry);
    await tester.tap(sentry);
    await tester.pumpAndSettle();
    expect(find.text('Back to Playgrounds').hitTestable(), findsOneWidget);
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
    await tester.tap(find.text('Back to Playgrounds'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Back to Admin'));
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
              child: NotificationPlaygrounds(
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
