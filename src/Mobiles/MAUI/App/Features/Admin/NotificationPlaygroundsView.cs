using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class NotificationPlaygroundsView : ContentView
{
    public NotificationPlaygroundsView(Action<string> showChannel, Button back)
    {
        var menu = Ui.Stack();
        menu.Add(Ui.ScreenHeader("Notifications", back));
        menu.Add(AdminView.MenuButton("Web Push", "notifications", () => showChannel("webpush")));
        menu.Add(AdminView.MenuButton("Mobile Push", "notifications", () => showChannel("mobilepush")));
        menu.Add(AdminView.MenuButton("In-App", "notifications", () => showChannel("inapp")));
        menu.Add(AdminView.MenuButton("Email", "mail", () => showChannel("email")));
        menu.Add(AdminView.MenuButton("SMS", "notifications", () => showChannel("sms")));
        Content = menu;
    }
}
