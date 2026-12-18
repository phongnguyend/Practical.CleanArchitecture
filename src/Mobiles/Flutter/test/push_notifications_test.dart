import 'package:flutter_test/flutter_test.dart';
import 'package:classified_ads_mobile/core/services/app_services.dart';
import 'package:classified_ads_mobile/core/services/push_notifications.dart';

class OpenTrackingServices extends AppServices {
  bool authenticated = false;
  bool offline = true;
  final calls = <String>[];
  @override
  bool get signedIn => authenticated;
  @override
  Future<dynamic> api(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    Future<void>? abortTrigger,
  }) async {
    calls.add('$method $path');
    if (offline) {
      throw Exception('offline');
    }
    return null;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test(
    'opening a push acknowledges once and tolerates tracking failure',
    () async {
      const id = '11111111-1111-4111-8111-111111111111';
      final services = OpenTrackingServices();
      final push = PushNotifications(services);
      await push.acknowledgeOpen(id);
      expect(services.calls, isEmpty);
      services.authenticated = true;
      await push.acknowledgeOpen(id);
      expect(services.calls, [
        'PUT notifications/mobilepush/deliveries/$id/opened',
      ]);
    },
  );
  test(
    'unconfigured push does not touch Firebase or request permission',
    () async {
      final push = PushNotifications(AppServices());
      await push.initialize(() {}, () {});
      await push.sync();
      expect(await push.consume(), isNull);
      await expectLater(push.enable(), throwsException);
      push.dispose();
    },
  );
  test('notification destinations are validated', () {
    expect(pushSection({'notificationId': 'bad'}), isNull);
    const id = '11111111-1111-4111-8111-111111111111';
    expect(
      pushSection({'notificationId': id, 'section': 'products'}),
      'notifications',
    );
    expect(
      pushSection({'notificationId': id, 'section': 'https://example.com'}),
      'notifications',
    );
  });
}
