using ClassifiedAds.Mobile.Shared;
using System.Text.Json;

namespace ClassifiedAds.Mobile.Features.Notifications;

public sealed class NotificationInbox : ContentView
{
    private readonly AppServices services;
    private readonly Func<Task> changed;
    private readonly VerticalStackLayout content = Ui.Stack();
    private int page = 1;
    private bool busy;

    public NotificationInbox(AppServices services, Func<Task> changed)
    {
        this.services = services;
        this.changed = changed;
        Content = content;
        Loaded += async (_, _) => await Refresh();
    }

    private async Task Refresh()
    {
        if (busy || !services.SignedIn)
        {
            return;
        }

        busy = true;
        try
        {
            content.Clear();
            content.Add(Ui.ScreenHeader("Notifications", refresh: Ui.Button("Refresh inbox", "refresh", Refresh)));
            content.Add(Ui.Text("Device notifications", true));
            if (!PushNotifications.Configured)
            {
                content.Add(Ui.Text("Push notifications are not configured for this build."));
            }

            var enable = Ui.Button("Enable notifications", "notifications", services.Push.Enable);
            enable.IsEnabled = PushNotifications.Configured;
            content.Add(enable);
            var disable = Ui.Button("Disable notifications", "close", services.Push.Disable);
            disable.IsEnabled = PushNotifications.Configured;
            content.Add(disable);
            var status = await services.Api.Get<JsonElement>("notifications/status");
            if (status.GetProperty("allowTestMessages").GetBoolean())
            {
                content.Add(Ui.Button("Send test notification", "notifications", async () =>
                {
                    await services.Api.Write("notifications/test", HttpMethod.Post);
                    await Refresh();
                }));
            }

            var result = await services.Api.Get<JsonElement>($"notifications/inbox?page={page}");
            if (!services.SignedIn)
            {
                content.Clear();
                return;
            }

            await changed();
            var items = result.GetProperty("items");
            content.Add(Ui.Text("Saved messages", true));
            foreach (var day in MessageDate.GroupByDay(items))
            {
                content.Add(MessageDate.Header(day.Key, day.Count()));
                foreach (var (item, created) in day)
                {
                    var unread = item.GetProperty("readAt").ValueKind == JsonValueKind.Null;
                    var card = Ui.Stack(Ui.Text(item.GetProperty("title").GetString() ?? "", true), Ui.Text(item.GetProperty("body").GetString() ?? ""));
                    card.Add(Ui.Text(created.ToString("t") + (unread ? " / Unread" : " / Read")));
                    var panel = Ui.Card(card);
                    if (unread)
                    {
                        panel.SetAppThemeColor(VisualElement.BackgroundColorProperty, Color.FromArgb("#e9efff"), Color.FromArgb("#243759"));
                        var id = item.GetProperty("id").GetString();
                        card.Add(Ui.Button("Mark as read", "view", async () =>
                        {
                            await services.Api.Write($"notifications/inbox/{id}/read", HttpMethod.Put);
                            await Refresh();
                        }));
                    }

                    content.Add(panel);
                }
            }

            if (items.GetArrayLength() == 0)
            {
                content.Add(Ui.Card(Ui.Text("No saved notifications yet.")));
            }

            var total = result.GetProperty("total").GetInt32();
            var summary = Ui.Text($"Page {page} \u00b7 {total} notifications");
            summary.HorizontalTextAlignment = TextAlignment.Center;
            content.Add(summary);
            var previous = Ui.Button("Previous", "back", async () =>
            {
                page--;
                await Refresh();
            });
            previous.IsEnabled = page > 1;
            var next = Ui.Button("Next", "next", async () =>
            {
                page++;
                await Refresh();
            });
            next.IsEnabled = page * 20 < total;
            content.Add(Ui.Actions(previous, next));
        }
        catch
        {
            content.Add(Ui.Text("Unable to load notifications. Refresh to try again."));
        }
        finally
        {
            busy = false;
        }
    }
}
