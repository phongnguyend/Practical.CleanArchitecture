using ClassifiedAds.Mobile.Core;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class AdminView : ContentView
{
    private readonly AppServices services;
    private readonly VerticalStackLayout content = Ui.Stack();
    private string page = "webpush";

    public AdminView(AppServices services)
    {
        this.services = services;
        Content = new ScrollView
        {
            Content = content
        };
        Render();
    }

    private Task Navigate(string target)
    {
        page = target == "playgrounds" ? "webpush" : target;
        Render();
        return Task.CompletedTask;
    }

    private void Render()
    {
        content.Clear();
        content.Add(Tab("Playgrounds", "configuration", "playgrounds", page != "admin"));
        if (page != "admin")
        {
            var tabs = new Grid
            {
                RowDefinitions = new RowDefinitionCollection { new(GridLength.Auto), new(GridLength.Auto), new(GridLength.Auto) },
                ColumnDefinitions = new ColumnDefinitionCollection
                {
                    new(GridLength.Star), new(GridLength.Star)
                }
            };
            tabs.Add(Tab("Mobile Push", "notifications", "mobilepush", page == "mobilepush"), 1, 0);
            tabs.Add(Tab("Web Push", "notifications", "webpush", page == "webpush"), 0);
            tabs.Add(Tab("Email", "mail", "email", page == "email"), 0, 1);
            tabs.Add(Tab("SMS", "notifications", "sms", page == "sms"), 1, 1);
            var crashlytics = Tab("Crashlytics", "configuration", "crashlytics", page == "crashlytics");
            tabs.Add(crashlytics, 0, 2);
            tabs.Add(Tab("Sentry", "configuration", "sentry", page == "sentry"), 1, 2);
            content.Add(tabs);
        }

        if (page == "crashlytics")
        {
            RenderCrashlytics();
        }
        else if (page == "sentry")
        {
            RenderSentry();
        }
        else if (page != "admin" && page != "playgrounds")
        {
            content.Add(new NotificationPlaygrounds(services, page));
        }
        else
        {
            content.Add(Ui.Text(page == "admin" ? "Admin" : "Playgrounds", true));
            content.Add(Ui.Text("Choose a playground to inspect its queue and compose a message."));
        }
    }

    private void RenderCrashlytics()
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
#if DEBUG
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
#endif
        content.Add(status);
    }

    private void RenderSentry()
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

    private View Tab(string label, string icon, string target, bool selected)
    {
        var button = Ui.Button(label, icon, () => Navigate(target));
        button.BorderWidth = 0;
        button.CornerRadius = 0;
        button.Padding = new Thickness(6, 8);
        button.TextColor = selected ? Ui.Primary : Color.FromArgb("#172554");
        button.ContentLayout = new Button.ButtonContentLayout(Button.ButtonContentLayout.ImagePosition.Top, 4);
        SemanticProperties.SetHint(button, selected ? "Selected tab" : "Open tab");
        var underline = new BoxView
        {
            HeightRequest = 3,
            Color = selected ? Ui.Primary : Color.FromArgb("#94a3b8")
        };
        return new VerticalStackLayout { Spacing = 0, Children = { button, underline } };
    }
}
