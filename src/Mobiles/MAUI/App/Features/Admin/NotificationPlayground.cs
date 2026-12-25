using ClassifiedAds.Mobile.Features.Notifications;
using ClassifiedAds.Mobile.Shared;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class NotificationPlayground : ContentView
{
    private readonly AppServices services;
    private readonly string channel;
    private readonly bool email;
    private readonly bool _forSelf;
    private readonly Func<Task> _onInboxChanged;

    private bool InApp => channel == "inapp";

    private bool WebPush => channel == "webpush";

    private string Path => channel == "mobilepush" ? "notifications/playground" : $"notifications/playgrounds/{channel}";
    private readonly VerticalStackLayout content = Ui.Stack();
    private readonly VerticalStackLayout history = Ui.Stack();
    private readonly Label status = Ui.Text("");
    private readonly Label feedback = Ui.Text("");
    private readonly Button queueButton;
    private bool busy;
    private string from = "";
    private string recipient = "";
    private string subject = "";
    private string message = "";

    public NotificationPlayground(AppServices services, string channel, Func<Task> onInboxChanged, Button back)
    {
        this.services = services;
        this.channel = channel;
        _onInboxChanged = onInboxChanged;
        email = channel == "email";
        _forSelf = InApp || channel == "mobilepush" || WebPush;
        Content = content;
        content.Add(Ui.ScreenHeader(InApp ? "In-App" : WebPush ? "Web Push" : _forSelf ? "Mobile Push" : email ? "Email" : "SMS", back,
            Ui.Button(InApp ? "Refresh messages" : "Refresh queue", "refresh", () => Run(Refresh))));
        content.Add(Ui.Text(InApp ? "Create an unread notification in your own inbox." : WebPush ? "Queue a notification for your own subscribed browsers." : _forSelf ? "Queue a notification for your own registered devices." : $"Queue a message for delivery by the existing {(email ? "Email" : "SMS")} worker."));
        if (!InApp)
        {
            content.Add(Ui.Card(status));
        }
        if (email)
        {
            var sender = Ui.Field(content, "From", from, value => from = value);
            sender.MaxLength = 254;
            sender.Keyboard = Keyboard.Email;
        }

        if (!_forSelf)
        {
            var to = Ui.Field(content, email ? "To" : "Phone number", recipient, value => recipient = value);
            to.MaxLength = email ? 254 : 16;
            to.Keyboard = email ? Keyboard.Email : Keyboard.Telephone;
        }

        if (email || _forSelf)
        {
            Ui.Field(content, _forSelf ? "Title" : "Subject", subject, value => subject = value).MaxLength = _forSelf ? 100 : 200;
        }
        else
        {
            content.Add(Ui.Text("International format, for example +15551234567."));
        }

        content.Add(Ui.Text("Message"));
        var editor = new Editor
        {
            Placeholder = "Message",
            MaxLength = _forSelf ? 500 : email ? 10000 : 1600,
            MinimumHeightRequest = 120,
            AutoSize = EditorAutoSizeOption.TextChanges,
        };
        editor.TextChanged += (_, e) => message = e.NewTextValue ?? "";
        content.Add(editor);
        if (_forSelf && !InApp)
        {
            content.Add(Ui.Text("Push notifications open the Notifications screen."));
        }

        queueButton = Ui.Button(InApp ? "Create notification" : "Queue message", "notifications", Queue);
        queueButton.IsEnabled = false;
        queueButton.BackgroundColor = Color.FromArgb("#e0e7ff");
        queueButton.BorderColor = Color.FromArgb("#a5b4fc");
        content.Add(queueButton);
        feedback.IsVisible = false;
        feedback.PropertyChanged += (_, e) =>
        {
            if (e.PropertyName == nameof(Label.Text))
            {
                feedback.IsVisible = !string.IsNullOrEmpty(feedback.Text);
            }
        };
        content.Add(feedback);
        content.Add(Ui.Text("Recent messages", true));
        content.Add(history);
        Loaded += async (_, _) => await Run(Refresh);
    }

    private Task Queue()
    {
        feedback.Text = "";
        if ((!_forSelf && string.IsNullOrWhiteSpace(recipient)) || string.IsNullOrWhiteSpace(message) || ((email || _forSelf) && string.IsNullOrWhiteSpace(subject)) || (email && string.IsNullOrWhiteSpace(from)))
        {
            feedback.Text = _forSelf ? "Title and message are required." : "Complete all required fields.";
            return Task.CompletedTask;
        }

        const string emailPattern = @"^[^\s@;]+@[^\s@;]+\.[^\s@;]+$";
        if (!_forSelf && (email ? !Regex.IsMatch(from.Trim(), emailPattern) || !Regex.IsMatch(recipient.Trim(), emailPattern) : !Regex.IsMatch(recipient.Trim(), @"^\+[1-9][0-9]{7,14}$")))
        {
            feedback.Text = email ? "Enter valid From and To email addresses." : "Enter a phone number in international format, for example +15551234567.";
            return Task.CompletedTask;
        }

        return Run(async () =>
        {
            object payload = _forSelf ? new { title = subject.Trim(), body = message.Trim() } : new { from = from.Trim(), recipient = recipient.Trim(), subject = subject.Trim(), body = message.Trim() };
            await services.Api.Write(Path, HttpMethod.Post, payload);
            feedback.Text = InApp ? "Notification created." : "Message queued successfully.";
            if (_forSelf)
            {
                await _onInboxChanged();
            }

            await Refresh();
        });
    }

    private async Task Run(Func<Task> action)
    {
        if (busy)
        {
            return;
        }

        busy = true;
        content.IsEnabled = false;
        feedback.Text = "";
        try
        {
            await action();
        }
        catch
        {
            feedback.Text = "Unable to access messages. Check the fields and try again.";
        }
        finally
        {
            busy = false;
            content.IsEnabled = true;
        }
    }

    private async Task Refresh()
    {
        var data = await services.Api.Get<JsonElement>(Path);
        if (!InApp)
        {
            var provider = data.GetProperty("provider").GetString();
            status.Text = $"Provider: {provider}. " + (_forSelf ? $"{(WebPush ? "Browser subscriptions" : "Registered devices")}: {data.GetProperty("deviceCount")}. " : "") + (provider == "Fake" ? "Delivery is simulated; no message is sent." : "Queued messages may be delivered to the specified recipient.");
        }

        queueButton.IsEnabled = true;
        history.Clear();
        var items = data.GetProperty("items");
        if (items.GetArrayLength() == 0)
        {
            history.Add(Ui.Card(Ui.Text(InApp ? "No notifications yet." : "No queued messages yet.")));
        }

        foreach (var day in MessageDate.GroupByDay(items))
        {
            history.Add(MessageDate.Header(day.Key, day.Count()));
            foreach (var (item, created) in day)
            {
                var details = Ui.Stack();
                var title = item.GetProperty("title").GetString();
                if (!string.IsNullOrWhiteSpace(title))
                {
                    details.Add(Ui.Text(title, true));
                }

                if (!_forSelf)
                {
                    details.Add(Ui.Text($"To: {item.GetProperty("recipient")}"));
                }

                details.Add(Ui.Text(item.GetProperty("body").GetString() ?? ""));
                var summary = InApp ? item.GetProperty("status").GetString() ?? ""
                    : _forSelf ? $"Pending: {item.GetProperty("pending")} / Completed: {item.GetProperty("completed")} / Failed: {item.GetProperty("failed")}"
                    : $"{item.GetProperty("status")} / Attempts: {item.GetProperty("attempts")}";
                details.Add(Ui.Text($"{summary} / {created:t}"));
                var panel = Ui.Card(details);
                if (InApp && item.GetProperty("status").GetString() == "Unread")
                {
                    panel.SetAppThemeColor(VisualElement.BackgroundColorProperty, Color.FromArgb("#e9efff"), Color.FromArgb("#243759"));
                }

                history.Add(panel);
            }
        }
    }
}
