namespace ClassifiedAds.Mobile.Core;

public static class ErrorReporting
{
    // Unexpected failures that the app handles itself. Unhandled exceptions reach each
    // provider through its own global handlers, so do not route them here.
    public static void Record(Exception exception)
    {
        SentryReporting.Record(exception);
        CrashlyticsReporting.Record(exception);
    }
}
