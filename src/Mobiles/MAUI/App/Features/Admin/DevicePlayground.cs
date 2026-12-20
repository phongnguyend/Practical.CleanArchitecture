using ClassifiedAds.Mobile.Shared;
using Microsoft.Maui.Controls.Shapes;
using System.Text.Json.Nodes;

namespace ClassifiedAds.Mobile.Features.Admin;

internal abstract class DevicePlayground : Grid
{
    private readonly string _name;
    private readonly ContentView _create;
    private readonly ContentView _body = new();
    private readonly Label _error = Ui.Text("");
    private int _version;
    private bool _busy;

    protected DevicePlayground(string name, Button back, string label)
    {
        _name = name;
        // Device permissions control availability independently of scroll visibility.
        _create = new ContentView
        {
            Content = Ui.FloatingCreateButton(label, "add", CreateRecord),
            HorizontalOptions = LayoutOptions.End,
            VerticalOptions = LayoutOptions.End,
            IsVisible = false,
        };
        _error.IsVisible = false;
        RowSpacing = 12;
        RowDefinitions.Add(new RowDefinition(GridLength.Auto));
        RowDefinitions.Add(new RowDefinition(GridLength.Auto));
        RowDefinitions.Add(new RowDefinition(GridLength.Star));
        this.Add(Ui.ScreenHeader(name, back, Ui.Button("Refresh", "refresh", Reload)));
        this.Add(_error, 0, 1);
        this.Add(_body, 0, 2);
        this.Add(_create, 0, 2);
        Loaded += async (_, _) =>
        {
            Window.Activated += OnActivated;
            await Reload();
        };
        Unloaded += (_, _) =>
        {
            _version++;
            if (Application.Current?.Windows.FirstOrDefault() is Window window)
            {
                window.Activated -= OnActivated;
            }
        };
    }

    protected static Label Muted(string text, int size = 14)
    {
        var label = Ui.Text(text);
        label.FontSize = size;
        label.SetAppThemeColor(Label.TextColorProperty, Color.FromArgb("#586a83"), Color.FromArgb("#bdc9dc"));
        return label;
    }

    protected static Border Circle(string text, int size, bool selected = false, bool today = false)
    {
        var caption = Ui.Text(text);
        caption.HorizontalTextAlignment = TextAlignment.Center;
        caption.VerticalTextAlignment = TextAlignment.Center;
        caption.FontAttributes = selected || today || size == 44 ? FontAttributes.Bold : FontAttributes.None;
        caption.FontSize = 16;
        var circle = new Border
        {
            StrokeShape = new RoundRectangle { CornerRadius = size / 2 },
            WidthRequest = size,
            HeightRequest = size,
            HorizontalOptions = LayoutOptions.Center,
            VerticalOptions = LayoutOptions.Center,
            Stroke = Ui.Primary,
            StrokeThickness = today ? 2 : 0,
            Content = caption,
        };
        if (selected)
        {
            circle.BackgroundColor = Ui.Primary;
            caption.TextColor = Colors.White;
        }
        else if (size == 44)
        {
            circle.SetAppThemeColor(BackgroundColorProperty, Color.FromArgb("#eef2ff"), Color.FromArgb("#36355c"));
            caption.SetAppThemeColor(Label.TextColorProperty, Color.FromArgb("#4338ca"), Color.FromArgb("#b6b5ff"));
        }

        return circle;
    }

    protected abstract Task CreateRecord();

    protected abstract View Render(JsonObject result);

    protected virtual JsonObject Query() => new();

    private async void OnActivated(object? sender, EventArgs e) => await Reload();

    private async Task<JsonObject> Execute(string action, JsonNode? args)
    {
        var request = args?.DeepClone().AsObject() ?? new JsonObject();
        request["action"] = action;
        return JsonNode.Parse(await DeviceAccess.Execute(_name, request.ToJsonString()))!.AsObject();
    }

    protected async Task Reload()
    {
        var current = ++_version;
        try
        {
            var result = await Execute("load", Query());
            if (current != _version)
            {
                return;
            }

            _error.IsVisible = false;
            var allowed = (bool)result["allowed"]!;
            _create.IsVisible = allowed && (_name == "Contacts" || result["sources"]!.AsArray().Count > 0);
            _body.Content = allowed ? Render(result) : Ui.Card(Ui.Stack(
                Ui.Text($"{_name} access", true),
                Muted($"Allow access to view and manage your {_name.ToLowerInvariant()} on this phone."),
                Ui.Button($"Allow {_name.ToLowerInvariant()} access", _name == "Contacts" ? "users" : "calendar", () => Send("allow")),
                Ui.Button("Open settings", "configuration", () => Send("settings"))));
        }
        catch
        {
            if (current == _version)
            {
                _error.Text = "Could not load data. Check access and refresh.";
                _error.IsVisible = true;
            }
        }
    }

    protected async Task Send(string action, JsonNode? args = null)
    {
        if (_busy)
        {
            return;
        }

        _busy = true;
        try
        {
            var response = await Execute(action, args);
            if (response["allowed"]?.GetValue<bool>() == false || action is "save" or "delete" or "create" or "edit" or "allow")
            {
                await Reload();
            }
        }
        catch
        {
            await Dialog.Message("Error", "Could not complete the request. Check access and refresh.");
        }
        finally
        {
            _busy = false;
        }
    }

    protected Button DeleteButton(Dialog dialog, JsonNode item, string name) =>
        Ui.Button("Delete", "delete", async () =>
        {
            if (await Dialog.Confirm($"Delete {name} from your phone?"))
            {
                await dialog.Close();
                await Send("delete", item);
            }
        }, danger: true);
}
