using ClassifiedAds.Mobile.Core;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class AdminView : ContentView
{
    private readonly AppServices services;
    private readonly Func<Task> _onInboxChanged;
    private string page = "admin";

    public AdminView(AppServices services, Func<Task> onInboxChanged)
    {
        this.services = services;
        _onInboxChanged = onInboxChanged;
        Render();
    }

    private Button MenuButton(string title, string icon, string target)
    {
        return Ui.Button(title, icon, () =>
        {
            page = target;
            Render();
            return Task.CompletedTask;
        });
    }

    private void Render()
    {
        var content = Ui.Stack();
        if (page == "admin")
        {
            content.Add(Ui.Text("Admin", true));
            content.Add(MenuButton("Playgrounds", "configuration", "playgrounds"));
        }
        else if (page == "playgrounds")
        {
            content.Add(MenuButton("Back to Admin", "back", "admin"));
            content.Add(Ui.Text("Playgrounds", true));
            content.Add(MenuButton("Web Push", "notifications", "webpush"));
            content.Add(MenuButton("Mobile Push", "notifications", "mobilepush"));
            content.Add(MenuButton("In-App", "notifications", "inapp"));
            content.Add(MenuButton("Email", "mail", "email"));
            content.Add(MenuButton("SMS", "notifications", "sms"));
            content.Add(MenuButton("Crashlytics", "configuration", "crashlytics"));
            content.Add(MenuButton("Sentry", "roles", "sentry"));
        }
        else
        {
            content.Add(MenuButton("Back to Playgrounds", "back", "playgrounds"));
            if (page == "crashlytics")
            {
                RenderCrashlytics(content);
            }
            else if (page == "sentry")
            {
                RenderSentry(content);
            }
            else
            {
                content.Add(new NotificationPlaygrounds(services, page, _onInboxChanged));
            }
        }

        Content = new ScrollView { Content = content };
    }

    private static void RenderCrashlytics(VerticalStackLayout content)
    {
        content.Add(Ui.Text("Crashlytics", true));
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
        content.Add(crash);
        content.Add(status);
    }

    private static void RenderSentry(VerticalStackLayout content)
    {
        content.Add(Ui.Text("Sentry", true));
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
    }
}
