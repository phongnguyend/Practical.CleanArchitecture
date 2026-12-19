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

    public DiagnosticsView(NotificationRefreshStatus refresh, AppServices services, Button back)
    {
        var status = Ui.Text("");
        var started = Ui.Text("");
        var finished = Ui.Text("");
        var signalR = Ui.Text("");
        Content = Ui.Stack(
            Ui.ScreenHeader("Diagnostics", back),
            Divider(),
            Ui.Text("Notification refresh", true),
            Ui.Text("Tap a time for UTC"),
            Ui.Text("Last refresh status", true), status,
            Ui.Text("Last refresh started at", true), started,
            Ui.Text("Last refresh finished at", true), finished,
            Divider(),
            Ui.Text("SignalR", true),
            Ui.Text("Connection status", true), signalR);

        var timer = Dispatcher.CreateTimer();
        timer.Interval = TimeSpan.FromSeconds(1);
        Label? selected = null;
        foreach (var label in new[] { started, finished })
        {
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
