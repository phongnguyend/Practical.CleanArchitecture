using ClassifiedAds.Mobile.Core;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class CrashlyticsPlaygroundView : ContentView
{
    public CrashlyticsPlaygroundView(Button back)
    {
        var content = Ui.Stack();
        content.Add(Ui.ScreenHeader("Crashlytics", back));
        var status = Ui.Text(CrashlyticsReporting.Available ? string.Empty : "Crashlytics is not enabled for this build.");
        var record = Ui.Button("Record non-fatal test report", "configuration", () =>
        {
            try
            {
                CrashlyticsReporting.RecordTest();
                status.Text = "Test report recorded locally. Check Firebase for delivery.";
            }
            catch (Exception)
            {
                status.Text = "Could not record the Crashlytics test report.";
            }

            return Task.CompletedTask;
        });
        record.IsEnabled = CrashlyticsReporting.Available;
        content.Add(Ui.Text("Record a handled error while keeping the app open."));
        content.Add(record);
        var crash = Ui.Button("Trigger test crash", "configuration", async () =>
        {
            if (await Dialog.Confirm("Crash this app now? Reopen it to send the test report."))
            {
                try
                {
                    CrashlyticsReporting.CrashForTest();
                }
                catch (Exception)
                {
                    status.Text = "Could not trigger the Crashlytics test crash.";
                }
            }
        }, danger: true);
        crash.IsEnabled = CrashlyticsReporting.Available;
        content.Add(status);
        content.Add(Ui.Card(Ui.Stack(Ui.Text("Test crash", true), Ui.Text("This closes the app immediately. Reopen it to send the report."), crash)));
        Content = content;
    }
}
