using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class PlaygroundsView : ContentView
{
    public PlaygroundsView(Action showNotifications, Action<ContentView> showDiagnostic, Action openCalendar, Action openContacts, Button back, Func<Button> backToPlaygrounds)
    {
        var menu = Ui.Stack();
        menu.Add(Ui.ScreenHeader("Playgrounds", back));
        menu.Add(AdminView.MenuButton("Notifications", "notifications", showNotifications));
        menu.Add(AdminView.MenuButton("Calendar", "calendar", openCalendar));
        menu.Add(AdminView.MenuButton("Contacts", "users", openContacts));
        menu.Add(AdminView.MenuButton("Crashlytics", "configuration", () => showDiagnostic(new CrashlyticsPlaygroundView(backToPlaygrounds()))));
        menu.Add(AdminView.MenuButton("Sentry", "roles", () => showDiagnostic(new SentryPlaygroundView(backToPlaygrounds()))));
        Content = menu;
    }
}
