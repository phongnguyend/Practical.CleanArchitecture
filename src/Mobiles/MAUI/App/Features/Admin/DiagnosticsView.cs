using ClassifiedAds.Mobile.Features.Notifications;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class DiagnosticsView : ContentView
{
    private static BoxView Divider()
    {
        var divider = new BoxView { HeightRequest = 1, HorizontalOptions = LayoutOptions.Fill };
        divider.SetAppThemeColor(BoxView.ColorProperty, Color.FromArgb("#dce3ed"), Color.FromArgb("#414954"));
        return divider;
    }

    private static Grid StatusRow(string label, Label value)
    {
        var badge = new Border
        {
            StrokeThickness = 0,
            StrokeShape = new Microsoft.Maui.Controls.Shapes.RoundRectangle { CornerRadius = 20 },
            Padding = new Thickness(12, 5),
            Content = value,
            VerticalOptions = LayoutOptions.Center
        };
        var row = new Grid
        {
            ColumnDefinitions = new ColumnDefinitionCollection(
                new ColumnDefinition(GridLength.Star), new ColumnDefinition(GridLength.Auto)),
            ColumnSpacing = 12
        };
        var title = Ui.Text(label);
        title.VerticalOptions = LayoutOptions.Center;
        row.Add(title);
        row.Add(badge, 1);
        value.FontFamily = "OpenSansSemibold";
        value.PropertyChanged += (_, args) =>
        {
            if (args.PropertyName != nameof(Label.Text))
            {
                return;
            }

            var (background, foreground) = value.Text switch
            {
                "Refreshed" or "Connected" => ("#dcfce7", "#166534"),
                "Failed" or "Disconnected" => ("#ffe4e6", "#9f1239"),
                _ => ("#fef3c7", "#92400e")
            };
            badge.BackgroundColor = Color.FromArgb(background);
            value.TextColor = Color.FromArgb(foreground);
        };
        return row;
    }

    public DiagnosticsView(NotificationRefreshStatus refresh, AppServices services, Button back, Action reauthenticate)
    {
        var status = Ui.Text("");
        var started = Ui.Text("");
        var finished = Ui.Text("");
        var signalR = Ui.Text("");
        var accessIssued = Ui.Text("");
        var accessExpires = Ui.Text("");
        var refreshIssued = Ui.Text("");
        var refreshExpires = Ui.Text("");
        var refreshFields = Ui.Stack(Ui.Text("Refresh token issued at"), refreshIssued, Ui.Text("Refresh token expires at"), refreshExpires);
        var missing = Ui.Text("Refresh token: Not issued");
        var hint = Ui.Text("Tap a time for UTC");
        hint.FontSize = 12;
        Content = Ui.Stack(
            Ui.ScreenHeader("Diagnostics", back),
            Divider(),
            Ui.Text("Notification refresh", true),
            StatusRow("Last refresh status", status),
            Ui.Text("Last refresh started at"), started,
            Ui.Text("Last refresh finished at"), finished,
            hint,
            Divider(),
            Ui.Text("SignalR", true),
            StatusRow("Connection status", signalR),
            Divider(),
            Ui.Text("Authentication", true),
            Ui.Text("Access token issued at"), accessIssued,
            Ui.Text("Access token expires at"), accessExpires,
            refreshFields, missing,
            AdminView.MenuButton("Reauthenticate", "login", reauthenticate));

        var timer = Dispatcher.CreateTimer();
        timer.Interval = TimeSpan.FromSeconds(1);
        Label? selected = null;
        foreach (var label in new[] { started, finished, accessIssued, accessExpires, refreshIssued, refreshExpires })
        {
            label.FontFamily = "OpenSansSemibold";
            label.SetAppThemeColor(Label.TextColorProperty, Color.FromArgb("#4338ca"), Color.FromArgb("#c4b5fd"));
            label.Padding = new Thickness(0, 6);
            var tap = new TapGestureRecognizer();
            tap.Tapped += (_, _) =>
            {
                selected = selected == label ? null : label;
                Update();
            };
            label.GestureRecognizers.Add(tap);
        }

        string Format(Label label, DateTime? at, string fallback = "Not yet") =>
            label == selected && at.HasValue ? NotificationRefreshStatus.Timestamp(at) : NotificationRefreshStatus.TimeAgo(at, fallback);

        void Update()
        {
            var access = services.AccessDates;
            var token = services.RefreshDates;
            accessIssued.Text = Format(accessIssued, access.IssuedAt, "Unavailable");
            accessExpires.Text = Format(accessExpires, access.ExpiresAt, "Unavailable");
            refreshFields.IsVisible = token != null;
            missing.IsVisible = token == null;
            refreshIssued.Text = Format(refreshIssued, token?.IssuedAt, "Unavailable");
            refreshExpires.Text = Format(refreshExpires, token?.ExpiresAt, "Unavailable");
            signalR.Text = services.SignalRStatus.ToString();
            status.Text = refresh.Status;
            started.Text = Format(started, refresh.StartedAt);
            finished.Text = Format(finished, refresh.FinishedAt, "-");
        }

        timer.Tick += (_, _) => Update();
        Loaded += (_, _) =>
        {
            timer.Start();
            refresh.Changed += Update;
            Update();
        };
        Unloaded += (_, _) =>
        {
            timer.Stop();
            refresh.Changed -= Update;
        };
    }
}
