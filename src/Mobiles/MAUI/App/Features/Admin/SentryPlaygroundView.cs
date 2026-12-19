using ClassifiedAds.Mobile.Core;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class SentryPlaygroundView : ContentView
{
    public SentryPlaygroundView(Button back)
    {
        var content = Ui.Stack();
        content.Add(Ui.ScreenHeader("Sentry", back));
        var status = Ui.Text(SentryReporting.Available ? string.Empty : "Sentry is not enabled for this build.");
        var record = Ui.Button("Record non-fatal test event", "configuration", () =>
        {
            try
            {
                SentryReporting.RecordTest();
                status.Text = "Test event recorded locally. Check Sentry for delivery.";
            }
            catch (Exception)
            {
                status.Text = "Could not record the Sentry test event.";
            }

            return Task.CompletedTask;
        });
        record.IsEnabled = SentryReporting.Available;
        content.Add(record);
        var crash = Ui.Button("Trigger test crash", "configuration", async () =>
        {
            if (await Dialog.Confirm("Crash this app now? Reopen it to send the test report."))
            {
                SentryReporting.CrashForTest();
            }
        }, danger: true);
        crash.IsEnabled = SentryReporting.Available;
        content.Add(crash);
        content.Add(status);
        Content = content;
    }
}
