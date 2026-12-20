using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class PlaygroundsView : ContentView
{
    public PlaygroundsView(Action showNotifications, Action<ContentView> showPlayground, Action openCalendar, Action openContacts, Button back, Func<Button> backToPlaygrounds)
    {
        var menu = Ui.Stack();
        menu.Add(Ui.ScreenHeader("Playgrounds", back));
        menu.Add(AdminView.MenuButton("Notifications", "notifications", showNotifications));
        menu.Add(Ui.Text("Device tools", true));
        menu.Add(AdminView.MenuButton("Calendar", "calendar", openCalendar));
        menu.Add(AdminView.MenuButton("Contacts", "users", openContacts));
        menu.Add(AdminView.MenuButton("Media", "image", () => showPlayground(new MediaPlaygroundView(backToPlaygrounds()))));
        menu.Add(AdminView.MenuButton("Location", "location", () => showPlayground(new LocationPlaygroundView(backToPlaygrounds()))));
        menu.Add(Ui.Text("Error reporting", true));
        menu.Add(AdminView.MenuButton("Crashlytics", "configuration", () => showPlayground(new CrashlyticsPlaygroundView(backToPlaygrounds()))));
        menu.Add(AdminView.MenuButton("Sentry", "roles", () => showPlayground(new SentryPlaygroundView(backToPlaygrounds()))));
        Content = menu;
    }
}
