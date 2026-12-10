import 'crashlytics_reporting.dart';
import 'sentry_reporting.dart';

class ErrorReporting {
  // Unexpected failures that the app handles itself. Framework and platform errors
  // reach each provider through its own global handlers, so do not route them here.
  static Future<void> record(Object error, StackTrace stack) async {
    await SentryReporting.record(error, stack);
    await CrashlyticsReporting.record(error, stack);
  }
}
