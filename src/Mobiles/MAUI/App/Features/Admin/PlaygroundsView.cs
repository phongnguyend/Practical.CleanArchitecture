using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class PlaygroundsView : ContentView
{
    public PlaygroundsView(Action showNotifications, Action<ContentView> showDiagnostic)
    {
        var menu = Ui.Stack();
        menu.Add(Ui.Text("Playgrounds", true));
        menu.Add(AdminView.MenuButton("Notifications", "notifications", showNotifications));
        menu.Add(AdminView.MenuButton("Crashlytics", "configuration", () => showDiagnostic(new CrashlyticsPlaygroundView())));
        menu.Add(AdminView.MenuButton("Sentry", "roles", () => showDiagnostic(new SentryPlaygroundView())));
        Content = menu;
    }
}
