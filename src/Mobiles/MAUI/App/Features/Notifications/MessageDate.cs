using ClassifiedAds.Mobile.Shared;
using Microsoft.Maui.Controls.Shapes;
using System.Globalization;
using System.Text.Json;

namespace ClassifiedAds.Mobile.Features.Notifications;

internal static class MessageDate
{
    public static IEnumerable<IGrouping<DateTime, (JsonElement Item, DateTime Created)>> GroupByDay(JsonElement items)
    {
        return items.EnumerateArray()
            .Select(item => (Item: item, Created: LocalTime(item)))
            .GroupBy(message => message.Created.Date);
    }

    public static Grid Header(DateTime day, int count)
    {
        var today = DateTime.Today;
        var label = day == today ? "Today" : day == today.AddDays(-1) ? "Yesterday" : day.ToString("ddd");
        var row = new Grid
        {
            Margin = new Thickness(0, 8, 0, 2),
            ColumnSpacing = 10,
            ColumnDefinitions = new ColumnDefinitionCollection
            {
                new ColumnDefinition(GridLength.Auto),
                new ColumnDefinition(GridLength.Auto),
                new ColumnDefinition(GridLength.Star),
                new ColumnDefinition(GridLength.Auto),
            },
        };
        var date = Ui.Text(day.ToString("MMM d, yyyy"));
        date.FontSize = 13;
        date.VerticalOptions = LayoutOptions.Center;
        var line = new BoxView { HeightRequest = 1, VerticalOptions = LayoutOptions.Center };
        line.SetAppThemeColor(BoxView.ColorProperty, Color.FromArgb("#dce3ed"), Color.FromArgb("#334155"));
        row.Add(Badge(label, true), 0);
        row.Add(date, 1);
        row.Add(line, 2);
        row.Add(Badge(count.ToString(), false), 3);
        SemanticProperties.SetHeadingLevel(row, SemanticHeadingLevel.Level2);
        SemanticProperties.SetDescription(row, $"{label}, {date.Text}, {count} messages on this page");
        return row;
    }

    private static Border Badge(string text, bool accent)
    {
        var label = Ui.Text(text);
        label.FontFamily = "OpenSansSemibold";
        label.FontSize = 13;
        if (accent)
        {
            label.SetAppThemeColor(Label.TextColorProperty, Ui.Primary, Color.FromArgb("#c7d2fe"));
        }

        var badge = new Border
        {
            Content = label,
            Padding = new Thickness(10, 4),
            StrokeThickness = 0,
            StrokeShape = new RoundRectangle { CornerRadius = accent ? 9 : 16 },
        };
        badge.SetAppThemeColor(VisualElement.BackgroundColorProperty,
            Color.FromArgb(accent ? "#eef2ff" : "#e2e8f0"),
            Color.FromArgb(accent ? "#312e81" : "#334155"));
        return badge;
    }

    private static DateTime LocalTime(JsonElement item)
    {
        var timestamp = item.GetProperty("createdAt").GetString();
        return DateTimeOffset.Parse(timestamp!, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal).LocalDateTime;
    }
}
