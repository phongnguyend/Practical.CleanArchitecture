using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class CalendarPlayground : Grid
{
    public CalendarPlayground(Button back)
    {
        RowSpacing = 12;
        RowDefinitions.Add(new RowDefinition(GridLength.Auto));
        RowDefinitions.Add(new RowDefinition(GridLength.Star));

        var body = new CalendarBody();
        var refresh = Ui.Button("Refresh", "refresh", () =>
        {
            body.Calendar?.Reload();
            return Task.CompletedTask;
        });
        var create = Ui.FloatingCreateButton("Add event", "add", () =>
        {
            body.Calendar?.AddEvent();
            return Task.CompletedTask;
        });
        create.IsVisible = false;
        body.AvailabilityChanged = available =>
        {
            create.IsVisible = available;
            create.IsEnabled = available;
        };
        this.Add(Ui.ScreenHeader("Calendar", back, refresh));
        this.Add(body, 0, 1);
        this.Add(create, 0, 1);
    }
}

internal sealed class CalendarBody : View
{
    internal CalendarHandler? Calendar => Handler as CalendarHandler;

    internal Action<bool>? AvailabilityChanged { get; set; }
}
