using ClassifiedAds.Mobile.Features.Notifications;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class AdminView : ContentView
{
    private readonly AppServices _services;
    private readonly NotificationRefreshStatus _refreshStatus;
    private readonly Func<Task> _onInboxChanged;

    public AdminView(AppServices services, Func<Task> onInboxChanged, NotificationRefreshStatus refreshStatus)
    {
        _services = services;
        _refreshStatus = refreshStatus;
        _onInboxChanged = onInboxChanged;
        ShowAdmin();
    }

    private void ShowAdmin()
    {
        var menu = Ui.Stack();
        menu.Add(Ui.Text("Admin", true));
        menu.Add(MenuButton("Playgrounds", "configuration", ShowPlaygrounds));
        menu.Add(MenuButton("Diagnostics", "history", () => Show(new DiagnosticsView(_refreshStatus, _services), "Back to Admin", ShowAdmin)));
        Content = new ScrollView { Content = menu };
    }

    private void ShowPlaygrounds()
    {
        Show(new PlaygroundsView(ShowNotifications, ShowDiagnostic), "Back to Admin", ShowAdmin);
    }

    private void ShowDiagnostic(ContentView view)
    {
        Show(view, "Back to Playgrounds", ShowPlaygrounds);
    }

    private void ShowNotifications()
    {
        Show(new NotificationPlaygroundsView(ShowChannel), "Back to Playgrounds", ShowPlaygrounds);
    }

    private void ShowChannel(string channel)
    {
        Show(new NotificationPlayground(_services, channel, _onInboxChanged), "Back to Notifications", ShowNotifications);
    }

    private void Show(View view, string backLabel, Action back)
    {
        var content = Ui.Stack();
        content.Add(MenuButton(backLabel, "back", back));
        content.Add(view);
        Content = new ScrollView { Content = content };
    }

    internal static Button MenuButton(string title, string icon, Action navigate)
    {
        return Ui.Button(title, icon, () =>
        {
            navigate();
            return Task.CompletedTask;
        });
    }
}
