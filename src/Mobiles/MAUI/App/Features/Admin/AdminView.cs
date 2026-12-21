using ClassifiedAds.Mobile.Features.Notifications;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class AdminView : ContentView
{
    private readonly AppServices _services;
    private readonly NotificationRefreshStatus _refreshStatus;
    private readonly Func<Task> _onInboxChanged;
    private readonly Action _reauthenticate;

    public AdminView(AppServices services, Func<Task> onInboxChanged, NotificationRefreshStatus refreshStatus, Action reauthenticate)
    {
        _services = services;
        _reauthenticate = reauthenticate;
        _refreshStatus = refreshStatus;
        _onInboxChanged = onInboxChanged;
        ShowAdmin();
    }

    private void ShowAdmin()
    {
        var menu = Ui.Stack();
        menu.Add(Ui.Text("Admin", true));
        menu.Add(MenuButton("Playgrounds", "configuration", ShowPlaygrounds));
        menu.Add(MenuButton("Diagnostics", "history", () => Show(new DiagnosticsView(_refreshStatus, _services, BackToAdmin(), _reauthenticate))));
        Content = new ScrollView { Content = menu };
    }

    private Button BackToAdmin() => MenuButton("Back to Admin", "back", ShowAdmin);

    private Button BackToPlaygrounds() => MenuButton("Back to Playgrounds", "back", ShowPlaygrounds);

    private void ShowPlaygrounds()
    {
        Show(new PlaygroundsView(ShowNotifications, Show, ShowCalendar, ShowContacts, BackToAdmin(), BackToPlaygrounds));
    }

    private void ShowCalendar()
    {
        Content = new CalendarPlaygroundView(BackToPlaygrounds());
    }

    private void ShowContacts()
    {
        Content = new ContactsPlaygroundView(BackToPlaygrounds());
    }

    internal bool CloseDevicePlayground()
    {
        if (Content is not CalendarPlaygroundView and not ContactsPlaygroundView)
        {
            return false;
        }

        ShowPlaygrounds();
        return true;
    }

    private void ShowNotifications()
    {
        Show(new NotificationPlaygroundsView(ShowChannel, BackToPlaygrounds()));
    }

    private void ShowChannel(string channel)
    {
        Show(new NotificationPlayground(_services, channel, _onInboxChanged, MenuButton("Back to Notifications", "back", ShowNotifications)));
    }

    private void Show(View view)
    {
        Content = new ScrollView { Content = view };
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
