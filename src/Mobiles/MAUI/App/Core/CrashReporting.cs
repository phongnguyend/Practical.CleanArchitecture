using System.Runtime.ExceptionServices;

namespace ClassifiedAds.Mobile.Core;

public static class CrashReporting
{
    private static bool enabled = false;

    public static bool Available => enabled;

    public static void RecordTest()
    {
        if (!Available)
        {
            throw new InvalidOperationException("Crashlytics is not enabled for this build.");
        }

#if FIREBASE_CRASHLYTICS
        var error = ExceptionDispatchInfo.SetCurrentStackTrace(new InvalidOperationException("Crashlytics playground test"));
        Plugin.Firebase.Crashlytics.CrossFirebaseCrashlytics.Current.RecordException(error);
#endif
    }

#if DEBUG
    public static void CrashForTest()
    {
        if (!Available)
        {
            throw new InvalidOperationException("Crashlytics is not enabled for this build.");
        }

#if ANDROID
        // Send a Java fatal exception through Android's Crashlytics handler, not a managed non-fatal report.
        var handler = Java.Lang.Thread.DefaultUncaughtExceptionHandler
            ?? throw new InvalidOperationException("Android's uncaught exception handler is unavailable.");
        handler.UncaughtException(Java.Lang.Thread.CurrentThread(), new Java.Lang.RuntimeException("Crashlytics playground test crash"));
#else
        Environment.FailFast("Crashlytics playground test crash");
#endif
    }
#endif

    public static void Initialize()
    {
#if FIREBASE_CRASHLYTICS
        if (enabled)
        {
            return;
        }

        var client = Plugin.Firebase.Crashlytics.CrossFirebaseCrashlytics.Current;
        client.SetCustomKey("framework", "MAUI");
        client.SetCrashlyticsCollectionEnabled(true);
        enabled = true;
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            if (args.ExceptionObject is Exception exception)
            {
                Record(exception, forwardToSentry: false);
            }
        };
        TaskScheduler.UnobservedTaskException += (_, args) => Record(args.Exception, forwardToSentry: false);
#endif
    }

    public static void Record(Exception exception, bool forwardToSentry = true)
    {
        if (forwardToSentry)
        {
            SentryReporting.Record(exception);
        }

        if (!enabled || exception is OperationCanceledException)
        {
            return;
        }

#if FIREBASE_CRASHLYTICS
        // Do not attach API response bodies, credentials, or exception messages.
        Plugin.Firebase.Crashlytics.CrossFirebaseCrashlytics.Current.RecordException(new SafeException(exception));
#endif
    }

#if FIREBASE_CRASHLYTICS
    private sealed class SafeException(Exception original) : Exception(original.GetType().Name)
    {
        public override string? StackTrace => original.StackTrace;
    }
#endif
}
