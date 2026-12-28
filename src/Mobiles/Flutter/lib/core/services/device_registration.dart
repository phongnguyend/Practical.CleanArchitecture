import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

import 'app_services.dart';

Future<void> registerDevice(AppServices services) async {
  const storage = FlutterSecureStorage();
  const key = 'classifiedads.installation';
  final id = await storage.read(key: key) ?? const Uuid().v4();
  await storage.write(key: key, value: id);
  await services.api(
    'me/devices',
    method: 'POST',
    body: {
      'deviceIdentifier': id,
      'deviceType': 'Mobile',
      'deviceName': 'Flutter on ${Platform.operatingSystem}',
      'applicationName': 'Flutter',
      'operatingSystem': Platform.operatingSystem,
    },
  );
}
