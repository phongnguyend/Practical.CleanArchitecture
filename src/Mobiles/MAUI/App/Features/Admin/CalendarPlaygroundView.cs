using ClassifiedAds.Mobile.Shared;
using System.Text.Json.Nodes;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class CalendarPlaygroundView(Button back) : DevicePlayground("Calendar", back, "Add event")
{
    private DateTime _date = DateTime.Today;
    private string _mode = "Details";
    private JsonObject[] _sources = [];

    private DateTime First => new(_date.Year, _date.Month, 1);

    private static long Stamp(DateTime value) => new DateTimeOffset(value).ToUnixTimeMilliseconds();

    private static DateTime Local(JsonNode value) => DateTimeOffset.FromUnixTimeMilliseconds(value.GetValue<long>()).LocalDateTime;

    protected override JsonObject Query() => new()
    {
        ["start"] = Stamp(First),
        ["end"] = Stamp(First.AddMonths(1)),
    };

    protected override Task CreateRecord() => Edit(null);

    private Task SelectDate(DateTime date)
    {
        _date = date;
        return Reload();
    }

    private async Task ChooseView()
    {
        var dialog = new Dialog("Calendar view");
        foreach (var mode in new[] { "Compact", "Stacked", "Details", "List" })
        {
            var button = Ui.Button(mode, mode.ToLowerInvariant(), async () =>
            {
                _mode = mode;
                await dialog.Close();
                await Reload();
            });
            button.BorderColor = mode == _mode ? Ui.Primary : Colors.Transparent;
            dialog.Body.Add(button);
        }

        await dialog.Show();
    }

    private static Button Icon(string label, string icon, Func<Task> action)
    {
        var button = Ui.Button(label, icon, action);
        button.Text = "";
        button.WidthRequest = 40;
        button.BorderWidth = 0;
        button.SetAppThemeColor(BackgroundColorProperty, Colors.Transparent, Color.FromArgb("#f8fafc"));
        button.MinimumHeightRequest = 44;
        button.Padding = 0;
        return button;
    }

    protected override View Render(JsonObject result)
    {
        _sources = result["sources"]!.AsArray().OfType<JsonObject>().ToArray();
        var events = result["items"]!.AsArray().OfType<JsonObject>().ToArray();
        var toolbar = new Grid { ColumnSpacing = 4 };
        foreach (var width in new[] { 0, 80, 40, 40, 40 })
        {
            toolbar.ColumnDefinitions.Add(new ColumnDefinition(width == 0 ? GridLength.Star : new GridLength(width)));
        }

        var label = Ui.Text(_date.ToString("MMMM yyyy"));
        label.FontSize = 16;
        label.FontAttributes = FontAttributes.Bold;
        label.HorizontalTextAlignment = TextAlignment.Start;
        label.VerticalTextAlignment = TextAlignment.Center;
        toolbar.Add(label);
        toolbar.Add(Icon("Previous month", "back", () => SelectDate(First.AddMonths(-1))), 2);
        toolbar.Add(Icon("Next month", "next", () => SelectDate(First.AddMonths(1))), 3);
        var today = Ui.Button("Today", "today", () => SelectDate(DateTime.Today));
        today.Padding = 0;
        today.BackgroundColor = Color.FromArgb("#eeedff");
        today.BorderWidth = 0;
        today.MinimumHeightRequest = 44;
        toolbar.Add(today, 1);
        toolbar.Add(Icon("Calendar view", "calendar", ChooseView), 4);

        var panel = Ui.Stack(toolbar);
        panel.Spacing = 4;
        var month = Ui.Card(panel);
        month.Padding = 8;
        var content = Ui.Stack(month);
        content.Padding = new Thickness(0, 0, 0, 88);
        if (_sources.Length == 0)
        {
            content.Add(Ui.Text("No writable calendar. Enable a calendar account and refresh."));
        }

        var grid = new Grid { RowSpacing = 1 };
        var height = _mode switch
        {
            "Compact" => 46,
            "Stacked" => 58,
            _ => 64,
        };
        var offset = (int)First.DayOfWeek;
        if (_mode != "List")
        {
            grid.RowDefinitions.Add(new RowDefinition(GridLength.Auto));
            for (var index = 0; index < 7; index++)
            {
                grid.ColumnDefinitions.Add(new ColumnDefinition(GridLength.Star));
                var weekday = Muted(new[] { "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat" }[index], 12);
                weekday.HeightRequest = 32;
                weekday.VerticalTextAlignment = TextAlignment.Center;
                weekday.HorizontalTextAlignment = TextAlignment.Center;
                grid.Add(weekday, index);
            }

            panel.Add(grid);
        }
        else if (events.Length == 0)
        {
            content.Add(Empty());
        }

        for (var cursor = First; cursor < First.AddMonths(1); cursor = cursor.AddDays(1))
        {
            var day = cursor;
            var entries = events.Where(item => Local(item["start"]!) < day.AddDays(1) && Local(item["end"]!) > day).ToArray();
            if (_mode != "List")
            {
                var index = offset + day.Day - 1;
                var row = 1 + index / 7;
                if (grid.RowDefinitions.Count <= row)
                {
                    grid.RowDefinitions.Add(new RowDefinition(new GridLength(height)));
                }

                if (_mode == "Details" && entries.Length > 1)
                {
                    grid.RowDefinitions[row].Height = new GridLength(80);
                }

                grid.Add(Cell(day, entries), index % 7, row);
            }

            if (_mode == "List" ? entries.Length == 0 : day != _date)
            {
                continue;
            }

            var heading = new Grid { ColumnDefinitions = { new(GridLength.Star), new(GridLength.Auto) } };
            var titleLabel = Ui.Text(day.ToString("dddd, MMM d"), true);
            titleLabel.FontSize = 19;
            heading.Add(titleLabel);
            var count = Muted(entries.Length == 1 ? "1 event" : $"{entries.Length} events", 13);
            count.VerticalTextAlignment = TextAlignment.Center;
            heading.Add(count, 1);
            content.Add(heading);
            if (entries.Length == 0)
            {
                content.Add(Empty());
            }

            foreach (var item in entries)
            {
                var time = (bool)item["allDay"]! ? "All day" : $"{Local(item["start"]!):t} - {Local(item["end"]!):t}";
                var title = item["title"]!.ToString();
                var details = string.Join("  \u00b7  ", new[] { item["calendar"]?.ToString(), item["location"]?.ToString() }
                    .Where(value => !string.IsNullOrWhiteSpace(value)));
                var name = Ui.Text(title.Length == 0 ? "Untitled" : title);
                name.FontSize = 18;
                name.FontAttributes = FontAttributes.Bold;
                var info = Ui.Stack(Muted(time), name, Muted(details));
                info.Spacing = 3;
                var row = new Grid
                {
                    ColumnSpacing = 12,
                    ColumnDefinitions = { new(new GridLength(4)), new(GridLength.Star), new(GridLength.Auto) },
                };
                row.Add(new BoxView { Color = Color.FromArgb($"#{(int)item["color"]!:X6}"), CornerRadius = 2 });
                row.Add(info, 1);
                var card = Ui.Card(row);
                card.Padding = 12;
                if ((bool)item["editable"]!)
                {
                    var tap = new TapGestureRecognizer();
                    tap.Tapped += async (_, _) => await Edit(item);
                    card.GestureRecognizers.Add(tap);
                    row.Add(Muted("\u203a", 24), 2);
                }
                else
                {
                    row.Add(Muted("Read only", 12), 2);
                }

                content.Add(card);
            }
        }

        return new ScrollView { Content = content };
    }

    private static View Empty()
    {
        var text = Muted("No events scheduled");
        text.HorizontalTextAlignment = TextAlignment.Center;
        var icon = new Image { Source = "action_calendar.png", HeightRequest = 28, WidthRequest = 28 };
        var hint = Muted("Choose another date or add an event.");
        hint.HorizontalTextAlignment = TextAlignment.Center;
        return Ui.Card(Ui.Stack(icon, text, hint));
    }

    private View Cell(DateTime day, JsonObject[] entries)
    {
        var cell = new VerticalStackLayout { Spacing = 2, Padding = 1 };
        cell.Add(Circle(day.Day.ToString(), 34, day == _date, day == DateTime.Today));
        var dots = new HorizontalStackLayout { Spacing = 2, HorizontalOptions = LayoutOptions.Center };
        foreach (var item in entries.Take(_mode == "Details" ? 2 : 3))
        {
            var color = Color.FromArgb($"#{(int)item["color"]!:X6}");
            if (_mode == "Details")
            {
                var title = Ui.Text(item["title"]!.ToString());
                title.FontSize = 11;
                title.HeightRequest = 18;
                title.LineBreakMode = LineBreakMode.TailTruncation;
                var marker = Ui.Card(title);
                marker.BackgroundColor = color.WithAlpha(0.2f);
                marker.Padding = new Thickness(3, 0);
                marker.StrokeThickness = 0;
                marker.StrokeShape = new Microsoft.Maui.Controls.Shapes.RoundRectangle { CornerRadius = 5 };
                cell.Add(marker);
            }
            else if (_mode == "Compact")
            {
                dots.Add(new BoxView { Color = color, HeightRequest = 5, WidthRequest = 5, CornerRadius = 3 });
            }
            else
            {
                cell.Add(new BoxView { Color = color, HeightRequest = 4, WidthRequest = 30, CornerRadius = 2,
                    HorizontalOptions = LayoutOptions.Center });
            }
        }

        if (_mode == "Compact")
        {
            cell.Add(dots);
        }

        SemanticProperties.SetDescription(cell, $"Day {day.Day}, {day:MMMM yyyy}, {entries.Length} events");
        var tap = new TapGestureRecognizer();
        tap.Tapped += async (_, _) => await SelectDate(day);
        cell.GestureRecognizers.Add(tap);
        return cell;
    }

    private async Task Edit(JsonObject? item)
    {
        var draft = item?.DeepClone().AsObject() ?? new JsonObject { ["source"] = _sources[0]["id"]!.ToString() };
        var title = item?["title"]?.ToString() ?? "";
        var location = item?["location"]?.ToString() ?? "";
        var from = item == null ? _date.AddHours(9) : Local(item["start"]!);
        var until = item == null ? from.AddHours(1) : Local(item["end"]!);
        var allDay = item?["allDay"]?.GetValue<bool>() ?? false;
        var start = new DatePicker { Date = from.Date };
        var end = new DatePicker { Date = until.Date };
        var startTime = new TimePicker { Time = from.TimeOfDay, IsVisible = !allDay };
        var endTime = new TimePicker { Time = until.TimeOfDay, IsVisible = !allDay };
        var endLabel = Ui.Text(allDay ? "Ends (exclusive)" : "Ends");
        var dialog = new Dialog(item == null ? "Add event" : "Edit event", () =>
        {
            var first = (start.Date ?? from.Date).Add(allDay ? TimeSpan.Zero : startTime.Time ?? TimeSpan.Zero);
            var last = (end.Date ?? until.Date).Add(allDay ? TimeSpan.Zero : endTime.Time ?? TimeSpan.Zero);
            if (string.IsNullOrWhiteSpace(title) || last <= first)
            {
                throw new InvalidOperationException("Enter a title and an end after the start.");
            }

            draft["title"] = title.Trim();
            draft["location"] = location;
            draft["allDay"] = allDay;
            draft["start"] = Stamp(first);
            draft["end"] = Stamp(last);
            return Task.FromResult(true);
        });
        Ui.Field(dialog.Body, "Title", title, value => title = value);
        Ui.Field(dialog.Body, "Location", location, value => location = value);
        if (item == null)
        {
            var picker = new Picker { Title = "Calendar", ItemsSource = _sources.Select(source => source["name"]!.ToString()).ToArray(), SelectedIndex = 0 };
            picker.SelectedIndexChanged += (_, _) =>
            {
                if (picker.SelectedIndex >= 0)
                {
                    draft["source"] = _sources[picker.SelectedIndex]["id"]!.ToString();
                }
            };
            dialog.Body.Add(picker);
        }

        Ui.Toggle(dialog.Body, "All day", allDay, value =>
        {
            allDay = value;
            startTime.IsVisible = endTime.IsVisible = !value;
            endLabel.Text = value ? "Ends (exclusive)" : "Ends";
            if (value && start.Date == end.Date)
            {
                end.Date = start.Date?.AddDays(1);
            }
        });
        dialog.Body.Add(Ui.Text("Starts"));
        dialog.Body.Add(start);
        dialog.Body.Add(startTime);
        dialog.Body.Add(endLabel);
        dialog.Body.Add(end);
        dialog.Body.Add(endTime);
        if (item != null)
        {
            dialog.Body.Add(DeleteButton(dialog, item, title));
        }

        if (await dialog.Show())
        {
            await Send("save", draft);
        }
    }
}
