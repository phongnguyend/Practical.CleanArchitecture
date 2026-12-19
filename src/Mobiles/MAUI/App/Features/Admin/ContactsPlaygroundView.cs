using ClassifiedAds.Mobile.Shared;
using System.Text.Json.Nodes;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class ContactsPlaygroundView(Button back) : DevicePlayground("Contacts", back, "Add contact")
{
    private string _filter = "All";
    private string _query = "";

    protected override Task CreateRecord() => Send("create");

    private static string Digits(string value) => new(value.Where(char.IsDigit).ToArray());

    private static string[] Values(JsonNode person, string field) =>
        person[field]!.AsArray().Select(item => item!.ToString()).ToArray();

    protected override View Render(JsonObject result)
    {
        var people = result["items"]!.AsArray().OfType<JsonObject>().ToArray();
        var search = new Entry { Placeholder = "Search name, phone or email", Text = _query };
        var field = Ui.Card(search);
        field.Padding = new Thickness(12, 0);
        field.HeightRequest = 50;
        var count = Muted("");
        var list = new CollectionView
        {
            ItemTemplate = new DataTemplate(() =>
            {
                var name = Ui.Text("");
                name.FontAttributes = FontAttributes.Bold;
                var detail = Muted("");
                var info = Ui.Stack(name, detail);
                info.Spacing = 3;
                var initial = Circle("", 44);
                var row = new Grid
                {
                    Padding = 12,
                    ColumnSpacing = 12,
                    ColumnDefinitions = { new(GridLength.Auto), new(GridLength.Star), new(GridLength.Auto) },
                };
                row.SetAppThemeColor(BackgroundColorProperty, Colors.White, Color.FromArgb("#1e293b"));
                row.Add(initial);
                row.Add(info, 1);
                row.Add(Muted("\u203a", 24), 2);
                row.BindingContextChanged += (_, _) =>
                {
                    if (row.BindingContext is JsonObject person)
                    {
                        name.Text = person["name"]!.ToString();
                        ((Label)initial.Content!).Text = name.Text.Length > 0 ? name.Text[..1].ToUpperInvariant() : "?";
                        detail.Text = Values(person, "phones").FirstOrDefault() ?? Values(person, "emails").FirstOrDefault() ?? person["company"]?.ToString();
                    }
                };
                var tap = new TapGestureRecognizer();
                tap.Tapped += async (_, _) =>
                {
                    if (row.BindingContext is JsonObject person)
                    {
                        await Details(person);
                    }
                };
                row.GestureRecognizers.Add(tap);
                return row;
            }),
            Footer = new BoxView { HeightRequest = 88, Color = Colors.Transparent },
        };
        var filters = new Grid { ColumnSpacing = 6 };
        void Filter()
        {
            var digits = Digits(_query);
            var matches = people.Where(person =>
            {
                var phones = Values(person, "phones");
                var emails = Values(person, "emails");
                var fields = phones.Concat(emails).Append(person["name"]!.ToString()).Append(person["company"]?.ToString() ?? "");
                return (_filter != "Phone" || phones.Length > 0) && (_filter != "Email" || emails.Length > 0) &&
                    (fields.Any(value => value.Contains(_query.Trim(), StringComparison.OrdinalIgnoreCase)) ||
                        (digits.Length > 0 && _query.All(c => char.IsDigit(c) || "+ ().-".Contains(c)) && phones.Any(number => Digits(number).Contains(digits))));
            }).ToArray();
            list.ItemsSource = matches;
            count.Text = matches.Length switch
            {
                0 => people.Length == 0 ? "No contacts yet." : "No matching contacts. Try a different search or filter.",
                1 => "1 contact",
                _ => $"{matches.Length} contacts",
            };
            foreach (var button in filters.Children.OfType<Button>())
            {
                var selected = button.Text == _filter;
                button.BackgroundColor = selected ? Ui.Primary : Colors.White;
                button.TextColor = selected ? Colors.White : Color.FromArgb("#1e293b");
                button.BorderColor = selected ? Ui.Primary : Color.FromArgb("#d5dfea");
            }
        }

        foreach (var (label, icon) in new[] { ("All", "users"), ("Phone", "phone"), ("Email", "mail") })
        {
            var button = Ui.Button(label, icon, () =>
            {
                _filter = label;
                Filter();
                return Task.CompletedTask;
            });
            button.Padding = 2;
            button.CornerRadius = 12;
            button.MinimumHeightRequest = 44;
            filters.ColumnDefinitions.Add(new ColumnDefinition(GridLength.Star));
            filters.Add(button, filters.ColumnDefinitions.Count - 1);
        }

        search.TextChanged += (_, args) =>
        {
            _query = args.NewTextValue ?? "";
            Filter();
        };
        Filter();
        var layout = new Grid { RowDefinitions = { new(GridLength.Auto), new(GridLength.Star) } };
        layout.Add(Ui.Stack(field, filters, count));
        layout.Add(list, 0, 1);
        return layout;
    }

    private async Task Details(JsonObject person)
    {
        var name = person["name"]!.ToString();
        var dialog = new Dialog(name);
        if (!string.IsNullOrEmpty(person["company"]?.ToString()))
        {
            dialog.Body.Add(Ui.Text(person["company"]!.ToString()));
        }

        foreach (var number in Values(person, "phones"))
        {
            dialog.Body.Add(Ui.Text(number));
            dialog.Body.Add(Ui.Actions(
                Ui.Button("Call", "phone", () => Send("call", new JsonObject { ["value"] = number })),
                Ui.Button("Message", "message", () => Send("message", new JsonObject { ["value"] = number }))));
        }

        foreach (var email in Values(person, "emails"))
        {
            dialog.Body.Add(Ui.Button(email, "mail", () => Send("email", new JsonObject { ["value"] = email })));
        }

        async Task Open(string action)
        {
            await dialog.Close();
            await Send(action, new JsonObject { ["id"] = person["id"]!.ToString() });
        }

        dialog.Body.Add(Ui.Button("Open in Contacts", "users", () => Open("view")));
        dialog.Body.Add(Ui.Actions(DeleteButton(dialog, person, name), Ui.Button("Edit", "edit", () => Open("edit"))));
        await dialog.Show();
    }
}
