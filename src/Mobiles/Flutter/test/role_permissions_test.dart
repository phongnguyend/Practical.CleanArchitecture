import 'package:classified_ads_mobile/core/services/app_services.dart';
import 'package:classified_ads_mobile/features/roles/role_permissions.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class PermissionServices extends AppServices {
  List<String> grants = [];
  final writes = <Map<String, dynamic>>[];

  @override
  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    Future<void>? abortTrigger,
  }) async {
    if (path != 'roles/test-role/permissions') {
      throw StateError(path);
    }
    if (method == 'PUT') {
      writes.add(body!);
      grants = List<String>.from(body['permissions']);
      return null;
    }
    return {
      'groups': [
        {
          'name': 'Products',
          'permissions': [
            {'key': 'add', 'label': 'Add product'},
            {'key': 'update', 'label': 'Update product'},
          ],
        },
      ],
      'permissions': grants,
    };
  }
}

void main() {
  testWidgets('save, reload and revoke role permissions', (tester) async {
    final services = PermissionServices();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: RolePermissions(services: services, roleId: 'test-role'),
          ),
        ),
      ),
    );

    Future<void> tap(String label) async {
      await tester.ensureVisible(find.text(label));
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
    }

    expect(find.text('Products'), findsNothing);
    await tap('Manage permissions');
    await tester.enterText(find.byType(TextField), 'update');
    await tester.pumpAndSettle();
    expect(find.text('Add product'), findsNothing);
    await tap('Select matches');
    expect(find.text('1 selected'), findsOneWidget);
    await tap('Discard changes');
    expect(find.text('0 selected'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '');
    await tester.pumpAndSettle();
    await tap('Select all');
    await tap('Update product');
    expect(find.text('1 selected'), findsOneWidget);
    await tap('Save permissions');
    expect(find.text('Permissions saved.'), findsOneWidget);
    await tap('Reload permissions');
    await tap('Add product');
    expect(find.text('0 selected'), findsOneWidget);
    await tap('Save permissions');
    expect(services.writes, [
      {
        'permissions': ['add'],
        'expectedPermissions': [],
      },
      {
        'permissions': [],
        'expectedPermissions': ['add'],
      },
    ]);
  });
}
