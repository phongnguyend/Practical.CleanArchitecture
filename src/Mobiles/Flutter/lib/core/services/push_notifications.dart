import 'dart:async';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter/services.dart';

import 'dart:io';

import 'app_services.dart';

const pushConfigured = bool.fromEnvironment('PUSH_NOTIFICATIONS_ENABLED');
const pushSections = {
  'home',
  'products',
  'files',
  'users',
  'roles',
  'configurationgroups',
  'auditlogentries',
  'notifications',
};
String? pushSection(Map<String, dynamic> data) {
  if (!RegExp(r'^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$')
      .hasMatch('${data['notificationId']}')) {
    return null;
  }
  return 'notifications';
}

class PushNotifications {
  PushNotifications(this.services);
  final AppServices services;
  final _storage = const FlutterSecureStorage();
  final List<StreamSubscription<dynamic>> _subscriptions = [];
  RemoteMessage? _pending;
  int _generation = 0;
  Future<void> initialize(
    void Function() opened,
    void Function() received,
  ) async {
    if (!pushConfigured) {
      return;
    }
    _subscriptions.add(
      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        _pending = message;
        opened();
      }),
    );
    _subscriptions.add(
      FirebaseMessaging.onMessage.listen((_) {
        if (services.signedIn) {
          received();
        }
      }),
    );
    _subscriptions.add(
      FirebaseMessaging.instance.onRegistered.listen((token) {
        unawaited(_register(token).catchError((Object _) {}));
      }),
    );
    _pending = await FirebaseMessaging.instance.getInitialMessage();
    opened();
  }

  Future<void> _register(String token) async {
    if (!services.signedIn ||
        await _storage.read(key: 'push.enabled') != 'true') {
      return;
    }
    final id = await _storage.read(key: 'push.installation');
    final registration = await services.api(
      'notifications/devices',
      method: 'POST',
      body: {
        'id': id,
        'app': 'Flutter',
        'platform': Platform.isIOS ? 'ios' : 'android',
        'token': token,
      },
    );
    await _storage.write(
      key: 'push.installation',
      value: registration['id'] as String,
    );
  }

  Future<void> sync() async {
    if (!pushConfigured ||
        !services.signedIn ||
        await _storage.read(key: 'push.enabled') != 'true') {
      return;
    }
    await FirebaseMessaging.instance.register();
  }

  Future<void> enable() async {
    if (!pushConfigured ||
        (await services.api('notifications/status'))['enabled'] != true) {
      throw Exception('Push notifications are not configured.');
    }
    final epoch = _generation;
    final permission = await FirebaseMessaging.instance.requestPermission();
    if (permission.authorizationStatus != AuthorizationStatus.authorized &&
        permission.authorizationStatus != AuthorizationStatus.provisional) {
      throw Exception(
        'Allow notifications in device settings to receive updates.',
      );
    }
    if (epoch != _generation || !services.signedIn) {
      throw Exception('Unlock your workspace before enabling notifications.');
    }
    if (Platform.isAndroid) {
      await const MethodChannel('classifiedads/push')
          .invokeMethod<void>('createChannel');
    }
    await FirebaseMessaging.instance.setAutoInitEnabled(true);
    await _storage.write(key: 'push.enabled', value: 'true');
    await sync();
  }

  Future<void> disable() async {
    _generation++;
    _pending = null;
    final id = await _storage.read(key: 'push.installation');
    await _storage.delete(key: 'push.enabled');
    try {
      if (id != null && services.signedIn) {
        await services.api('notifications/devices/$id', method: 'DELETE');
      }
    } finally {
      await _storage.delete(key: 'push.installation');
      if (pushConfigured) {
        await FirebaseMessaging.instance.setAutoInitEnabled(false);
        await FirebaseMessaging.instance.unregister();
      }
    }
  }

  Future<String?> consume() async {
    if (!services.signedIn || _pending == null) {
      return null;
    }
    final data = _pending!.data;
    _pending = null;
    await acknowledgeOpen(
      data['deliveryId'] is String ? data['deliveryId'] as String : null,
    );
    final section = pushSection(data);
    return section;
  }

  Future<void> acknowledgeOpen(String? deliveryId) async {
    if (!services.signedIn ||
        deliveryId == null ||
        !RegExp(r'^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$')
            .hasMatch(deliveryId)) {
      return;
    }
    try {
      await services.api(
        'notifications/mobilepush/deliveries/$deliveryId/opened',
        method: 'PUT',
      );
    } catch (_) {
      // Tracking must not prevent opening Notifications.
    }
  }

  void dispose() {
    for (final subscription in _subscriptions) {
      unawaited(subscription.cancel());
    }
  }
}
