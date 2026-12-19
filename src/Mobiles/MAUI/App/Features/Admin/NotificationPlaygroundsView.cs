using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class NotificationPlaygroundsView : ContentView
{
    public NotificationPlaygroundsView(Action<string> showChannel, Button back)
    {
        var menu = Ui.Stack();
        menu.Add(Ui.ScreenHeader("Notifications", back));
        menu.Add(Ui.Text("Choose a channel to compose a message and review its history."));
        menu.Add(Ui.Text("Push notifications", true));
        menu.Add(AdminView.MenuButton("Web Push", "notifications", () => showChannel("webpush")));
        menu.Add(AdminView.MenuButton("Mobile Push", "notifications", () => showChannel("mobilepush")));
        menu.Add(Ui.Text("Messages", true));
        menu.Add(AdminView.MenuButton("In-App", "notifications", () => showChannel("inapp")));
        menu.Add(AdminView.MenuButton("Email", "mail", () => showChannel("email")));
        menu.Add(AdminView.MenuButton("SMS", "phone", () => showChannel("sms")));
        Content = menu;
    }
}
