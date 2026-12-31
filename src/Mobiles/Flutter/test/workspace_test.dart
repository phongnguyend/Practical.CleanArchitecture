import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:classified_ads_mobile/shared/models/record.dart';
import 'package:classified_ads_mobile/shared/widgets/record_page.dart';
import 'package:classified_ads_mobile/core/permission_keys.dart';
import 'package:classified_ads_mobile/core/services/app_services.dart';
import 'package:classified_ads_mobile/app/app.dart';
import 'package:classified_ads_mobile/features/products/model.dart';
import 'package:classified_ads_mobile/features/products/details.dart';
import 'package:classified_ads_mobile/features/files/model.dart';
import 'package:classified_ads_mobile/features/files/form.dart';
import 'package:classified_ads_mobile/features/users/model.dart';
import 'package:classified_ads_mobile/features/users/form.dart';
import 'package:classified_ads_mobile/features/users/user_actions.dart';
import 'package:classified_ads_mobile/features/configurationgroups/model.dart';
import 'package:classified_ads_mobile/features/configurationgroups/details.dart';

class SignedOutServices extends AppServices {
  @override
  Future<String> readTheme() async => 'system';
  @override
  Future<void> saveTheme(String value) async {}
  @override
  Future<void> restore() async {}
  @override
  Future<void> stopNotifications() async {}
}

class WorkspaceServices extends SignedOutServices {
  late void Function(String) receive;
  WorkspaceServices({this.unreadCount = 31});
  final int unreadCount;
  @override
  bool get signedIn => true;
  @override
  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Json? body,
    Future<void>? abortTrigger,
  }) async => path == 'me/permissions'
      ? [
          {'key': PermissionKeys.getProducts},
        ]
      : path == 'notifications/unread-count'
      ? {'unreadCount': unreadCount}
      : path.startsWith('notifications/')
      ? {'items': [], 'total': 0, 'allowTestMessages': false}
      : [
          {
            'id': 'product-1',
            'name': 'Sample product',
            'code': 'P01',
            'description': 'Example',
          },
        ];
  @override
  Future<void> startNotifications(void Function(String) received) async {
    receive = received;
  }
}

class DelayedCountServices extends WorkspaceServices {
  final delayed = Completer<Json>();
  int requests = 0;
  bool canceled = false;

  @override
  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Json? body,
    Future<void>? abortTrigger,
  }) async {
    if (path == 'notifications/unread-count') {
      requests++;
      if (requests == 2) {
        abortTrigger?.then((_) {
          canceled = true;
        });
        return delayed.future;
      }
      return {'unreadCount': requests};
    }
    return super.api(path, method: method, body: body);
  }
}

void main() {
  testWidgets('Unread count polls every 30 seconds without overlapping', (
    tester,
  ) async {
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    final services = DelayedCountServices();
    await tester.pumpWidget(ClassifiedAdsApp(services: services));
    await tester.pumpAndSettle();
    expect(services.requests, 1);
    await tester.pump(const Duration(seconds: 29));
    expect(services.requests, 1);
    await tester.pump(const Duration(seconds: 1));
    expect(services.requests, 2);
    await tester.pump(const Duration(seconds: 30));
    expect(services.requests, 2);
    services.delayed.completeError(Exception('Offline'));
    await tester.pump();
    expect(find.text('1'), findsOneWidget);
    await tester.pump(const Duration(seconds: 30));
    await tester.pump();
    expect(services.requests, 3);
    expect(find.text('3'), findsOneWidget);
  });

  testWidgets('Resume cancels the old poll and ignores a late result', (
    tester,
  ) async {
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    final services = DelayedCountServices();
    await tester.pumpWidget(ClassifiedAdsApp(services: services));
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 30));
    expect(services.requests, 2);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(services.canceled, isTrue);
    expect(services.requests, 3);
    expect(find.text('3'), findsOneWidget);
    services.delayed.complete({'unreadCount': 2});
    await tester.pumpAndSettle();
    expect(find.text('3'), findsOneWidget);
    expect(services.requests, 3);
  });

  testWidgets('Live notifications appear only as a snackbar', (tester) async {
    final services = WorkspaceServices();
    await tester.pumpWidget(ClassifiedAdsApp(services: services));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Notifications'));
    await tester.pumpAndSettle();
    expect(find.text('No saved notifications yet.'), findsOneWidget);
    expect(
      find.text('Live messages appear here while the app is active.'),
      findsNothing,
    );
    services.receive('Transient notice');
    await tester.pumpAndSettle();
    expect(find.text('Transient notice'), findsOneWidget);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    expect(find.text('Transient notice'), findsNothing);
  });

  test('Passwords require matching confirmation and preserve whitespace', () {
    expect(validatePassword(' secret ', 'secret'), isNotNull);
    expect(validatePassword(' secret ', ' secret '), isNull);
  });
  test('Products and files validate their own constraints', () {
    expect(Product(name: 'ab').validate(), contains('at least 3'));
    expect(
      Product(name: 'Valid', code: 'abc', description: 'Example').validate(),
      isNull,
    );
    expect(StoredFile(name: 'Report').validate(), contains('required'));
    expect(
      StoredFile(name: 'Report', description: 'Example').validate(),
      isNull,
    );
  });
  test(
    'User API payload preserves account fields and normalizes optional date',
    () {
      final user = User(
        id: 'u1',
        userName: 'tester',
        email: ' test@example.com ',
        accessFailedCount: 2,
        emailConfirmed: true,
      );
      expect(user.validate(), isNull);
      expect(user.toPayload()['id'], 'u1');
      expect(user.toPayload()['email'], 'test@example.com');
      expect(user.toPayload()['accessFailedCount'], 2);
      expect(user.toPayload()['lockoutEnd'], isNull);
      user.accessFailedCount = -1;
      expect(user.validate(), contains('nonnegative'));
    },
  );
  test('Configuration payload preserves exact values', () {
    final setting = ConfigurationEntry(
      key: 'Setting',
      value: '  exact  ',
      isSensitive: true,
    );
    expect(setting.validate(), isNull);
    expect(setting.toPayload()['value'], '  exact  ');
  });
  testWidgets('Sensitive details are masked and history highlights changes', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              ConfigurationEntryDetails(
                ConfigurationEntry(
                  key: 'Setting',
                  value: 'secret',
                  isSensitive: true,
                ),
              ),
              ProductHistory(
                Product(name: 'Updated product'),
                changed: const {'name': true},
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('secret'), findsNothing);
    expect(find.text('******'), findsOneWidget);
    expect(find.text('Name · Changed'), findsOneWidget);
    expect(find.text('Updated product'), findsOneWidget);
  });
  testWidgets('File edit keeps filename and encryption read-only', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StoredFileForm(
            value: StoredFile(
              id: 'f1',
              fileName: 'report.pdf',
              encrypted: true,
            ),
            changed: () {},
            services: SignedOutServices(),
            file: null,
            pick: (_) {},
            busy: false,
          ),
        ),
      ),
    );
    final filename = tester.widget<TextField>(
      find.byWidgetPredicate(
        (widget) =>
            widget is TextField && widget.decoration?.labelText == 'File name',
      ),
    );
    expect(filename.enabled, false);
    expect(
      tester.widget<SwitchListTile>(find.byType(SwitchListTile)).onChanged,
      isNull,
    );
  });
  testWidgets('Footer places Notifications between Admin and Menu', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(ClassifiedAdsApp(services: WorkspaceServices()));
    await tester.pumpAndSettle();
    final bell = find.byTooltip('Notifications');
    final theme = find.byTooltip('Theme');
    expect(bell, findsOneWidget);
    expect(find.bySemanticsLabel('Notifications'), findsOneWidget);
    expect(
      tester.getSemantics(find.bySemanticsLabel('Notifications')),
      matchesSemantics(
        label: 'Notifications',
        hint: '31 unread notifications',
        isButton: true,
        hasSelectedState: true,
        hasTapAction: true,
      ),
    );
    expect(find.text('Notifications'), findsOneWidget);
    expect(tester.getRect(bell).top, greaterThan(tester.getRect(theme).bottom));
    expect(
      tester.getRect(find.text('Admin')).right,
      lessThan(tester.getRect(bell).left),
    );
    expect(
      tester.getRect(bell).right,
      lessThan(tester.getRect(find.text('Menu')).left),
    );
    semantics.dispose();
  });

  for (final count in [31, 150]) {
    testWidgets('Unread badge $count fits inside the notification button', (
      tester,
    ) async {
      await tester.pumpWidget(
        ClassifiedAdsApp(services: WorkspaceServices(unreadCount: count)),
      );
      await tester.pumpAndSettle();
      final bell = tester.getRect(find.byTooltip('Notifications'));
      final badge = tester.getRect(find.byType(Badge));
      final theme = tester.getRect(find.byTooltip('Theme'));
      expect(badge.left, greaterThanOrEqualTo(bell.left));
      expect(bell.right - badge.right, greaterThanOrEqualTo(3));
      expect(badge.top - bell.top, greaterThanOrEqualTo(3));
      expect(badge.bottom, lessThanOrEqualTo(bell.bottom));
      expect(badge.right, lessThanOrEqualTo(theme.left));
      expect(find.text(count > 99 ? '99+' : '$count'), findsOneWidget);
    });
  }

  testWidgets('Drawer is the only menu and can be dismissed', (tester) async {
    await tester.pumpWidget(ClassifiedAdsApp(services: WorkspaceServices()));
    await tester.pumpAndSettle();
    expect(find.text('Products'), findsNothing);
    await tester.tap(find.bySemanticsLabel('Open menu'));
    await tester.pumpAndSettle();
    expect(find.text('Products'), findsOneWidget);
    expect(find.text('Users'), findsNothing);
    expect(find.text('Sign out'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Close menu'));
    await tester.pumpAndSettle();
    expect(find.text('Products'), findsNothing);
    expect(find.text('Sign out'), findsNothing);
  });

  testWidgets('Email can return to channels after scrolling to history', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 740));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(ClassifiedAdsApp(services: WorkspaceServices()));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Admin'));
    await tester.pumpAndSettle();
    for (final label in ['Playgrounds', 'Notifications', 'Email']) {
      await tester.tap(find.widgetWithText(TextButton, label));
      await tester.pumpAndSettle();
    }

    final form = find.byKey(const ValueKey('email'));
    final back = find.byTooltip('Back to Notifications');
    await tester.drag(form, const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Queue message'));
    await tester.pumpAndSettle();
    expect(find.text('Complete all required fields.'), findsOneWidget);
    expect(find.text('Recent messages').hitTestable(), findsOneWidget);
    expect(back.hitTestable(), findsNothing);

    await tester.drag(form, const Offset(0, 300));
    await tester.pumpAndSettle();
    // Wait for the workspace bars to return before checking the tap target.
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(
      tester.getTopLeft(back).dy,
      greaterThanOrEqualTo(tester.getBottomLeft(find.byType(AppBar)).dy),
    );
    await tester.tap(back);
    await tester.pumpAndSettle();
    expect(find.text('Web Push'), findsOneWidget);
    expect(find.byTooltip('Back to Playgrounds'), findsOneWidget);
  });

  testWidgets('Products load and invalid edits stay open', (tester) async {
    await tester.pumpWidget(ClassifiedAdsApp(services: WorkspaceServices()));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('Open menu'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Products'));
    await tester.pumpAndSettle();
    expect(find.text('Sample product'), findsOneWidget);
    expect(find.text('Search records'), findsOneWidget);
    await tester.tap(find.text('Add new'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.text('Name is required.'), findsOneWidget);
    expect(find.text('Save'), findsOneWidget);
  });

  testWidgets('User validation stays above Save while fields scroll', (
    tester,
  ) async {
    final services = SignedOutServices();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: EntityEditor<User>(
            title: 'Add Users',
            value: User(),
            serialize: (value) => value.toJson(),
            validate: (value) => value.validate(),
            form: (value, changed, file, pick, busy) => UserForm(
              value: value,
              changed: changed,
              services: services,
              file: file,
              pick: pick,
              busy: busy,
            ),
            save: (_, _) async => fail('Invalid user should not be saved'),
          ),
        ),
      ),
    );
    final save = find.text('Save');
    await tester.tap(save);
    await tester.pumpAndSettle();
    final message = find.text('Username is required.');
    final bounds = tester.getRect(message);
    expect(bounds.bottom, lessThan(tester.getRect(save).top));
    final username = find.byType(TextFormField).first;
    final before = tester.getTopLeft(username);
    await tester.drag(username, const Offset(0, -200));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(username).dy, lessThan(before.dy));
    expect(tester.getRect(message), bounds);
  });

  testWidgets('Signed out does not expose records', (tester) async {
    await tester.pumpWidget(ClassifiedAdsApp(services: SignedOutServices()));
    await tester.pumpAndSettle();
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.bySemanticsLabel('Open menu'), findsNothing);
    expect(find.byTooltip('Notifications'), findsNothing);
    expect(find.text('Add new'), findsNothing);
    final heading = find.text('Your workspace, anywhere.');
    final button = find.widgetWithText(FilledButton, 'Sign in');
    final screen = tester.getRect(find.byType(Scaffold));
    final action = tester.getRect(button);
    expect(action.left - screen.left, closeTo(16, 1));
    expect(screen.right - action.right, closeTo(16, 1));
    expect(action.height, greaterThanOrEqualTo(44));
    expect(
      action.top - tester.getRect(heading).bottom,
      greaterThanOrEqualTo(16),
    );
    expect(tester.widget<Text>(heading).style?.fontSize, 24);
  });

  testWidgets(
    'Changed product prompts before discard and preserves draft on Cancel',
    (tester) async {
      await tester.pumpWidget(ClassifiedAdsApp(services: WorkspaceServices()));
      await tester.pumpAndSettle();
      await tester.tap(find.bySemanticsLabel('Open menu'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Products'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add new'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextFormField).first,
        'Unsaved product',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(find.text('Discard unsaved changes?'), findsOneWidget);
      await tester.tap(find.widgetWithText(TextButton, 'Cancel').last);
      await tester.pumpAndSettle();
      expect(find.text('Unsaved product'), findsOneWidget);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Confirm'));
      await tester.pumpAndSettle();
      expect(find.text('Save'), findsNothing);
    },
  );
}
