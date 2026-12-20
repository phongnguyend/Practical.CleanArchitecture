#if ANDROID
using MotionEventActions = Android.Views.MotionEventActions;
#endif
using ClassifiedAds.Mobile.Shared;
using System.Globalization;
using System.Text.Json;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class LocationMapView : ContentView
{
    private static readonly HttpClient Client = new() { Timeout = TimeSpan.FromSeconds(15) };
    private readonly AbsoluteLayout _map = new() { IsClippedToBounds = true, BackgroundColor = Color.FromArgb("#e5eaf0") };
    private readonly Picker _picker = new() { Title = "Map provider", IsVisible = false };
    private readonly Dictionary<string, Uri?> _providers = new() { ["OpenStreetMap"] = null };
    private readonly Label _center = Ui.Text(string.Empty);
    private readonly Label _error = Ui.Text("Map unavailable. Check your connection or switch providers.");
    private readonly Label _credit = Ui.Text("\u00a9 OpenStreetMap contributors - openstreetmap.org/copyright");
    private readonly Button _minus = new() { Text = "\u2212" };
    private readonly Button _plus = new() { Text = "+" };
    private readonly double _originX;
    private readonly double _originY;
    private double _x;
    private double _y;
    private int _zoom = 15;
    private int _frame;
    private readonly Label _level = Ui.Text("Zoom 15");
    private readonly Button _retry = new() { Text = "Retry map", IsVisible = false };
    private readonly Location _location;
    private readonly string _initialProvider;
    private bool _pinching;

    private static void StyleControl(Button button, string label)
    {
        SemanticProperties.SetDescription(button, label);
        button.WidthRequest = 46;
        button.HeightRequest = 46;
        button.MinimumWidthRequest = 0;
        button.MinimumHeightRequest = 0;
        button.Padding = 0;
        button.FontSize = 22;
        button.CornerRadius = 12;
        button.BackgroundColor = Colors.White;
        button.TextColor = Color.FromArgb("#172554");
        button.BorderColor = Color.FromArgb("#cbd5e1");
        button.BorderWidth = 1;
    }

    public LocationMapView(Location location, Func<Task> locate, Func<Task> open, LocationMapView? source = null)
    {
        _location = location;
        _initialProvider = source?._picker.SelectedItem as string ?? "OpenStreetMap";
        _originX = _x = (location.Longitude + 180) / 360;
        _originY = _y = (1 - Math.Asinh(Math.Tan(Math.Clamp(location.Latitude, -85.051128, 85.051128) * Math.PI / 180)) / Math.PI) / 2;
        _picker.Items.Add("OpenStreetMap");
        _picker.SelectedIndex = 0;
        _picker.SelectedIndexChanged += (_, _) => Draw();
        _credit.FontSize = 11;
        _error.IsVisible = false;
        if (source != null)
        {
            _x = source._x;
            _y = source._y;
            _zoom = source._zoom;
        }

        StyleControl(_minus, "Zoom out");
        StyleControl(_plus, "Zoom in");
        // Keep the touch surface stationary while its map layer scales.
        var viewport = new Grid { IsClippedToBounds = true, BackgroundColor = Colors.Transparent };
        _map.InputTransparent = true;
        viewport.Add(_map);
        SemanticProperties.SetDescription(viewport, "Location map");
#if ANDROID
        viewport.HandlerChanging += (_, args) =>
        {
            if (args.OldHandler?.PlatformView is Android.Views.View oldView)
            {
                oldView.Touch -= OnMapTouch;
            }
        };
        viewport.HandlerChanged += (_, _) =>
        {
            if (viewport.Handler?.PlatformView is Android.Views.View view)
            {
                view.Touch += OnMapTouch;
            }
        };
#else
        var pan = new PanGestureRecognizer();
        pan.PanUpdated += OnPan;
        var pinch = new PinchGestureRecognizer();
        pinch.PinchUpdated += OnPinch;
        viewport.GestureRecognizers.Add(pan);
        viewport.GestureRecognizers.Add(pinch);
#endif
        _retry.Clicked += (_, _) => Draw();
        _map.SizeChanged += (_, _) => Draw();
        _minus.Clicked += (_, _) =>
        {
            _zoom--;
            Draw();
        };
        _plus.Clicked += (_, _) =>
        {
            _zoom++;
            Draw();
        };
        var recenter = new Button { Text = "\u25ce" };
        StyleControl(recenter, "Recenter");
        recenter.Clicked += (_, _) =>
        {
            _x = _originX;
            _y = _originY;
            _zoom = 15;
            Draw();
        };
        var toggle = new Button { Text = source == null ? "\u2197" : "\u2199" };
        StyleControl(toggle, source == null ? "Maximize map" : "Restore map");
        toggle.Clicked += async (_, _) =>
        {
            toggle.IsEnabled = false;
            try
            {
                if (source == null)
                {
                    var large = new LocationMapView(_location, locate, open, this);
                    var page = new ContentPage { Content = large, Padding = 12 };
                    page.Disappearing += (_, _) =>
                    {
                        _x = large._x;
                        _y = large._y;
                        _zoom = large._zoom;
                        _picker.SelectedItem = large._picker.SelectedItem;
                        Draw();
                    };
                    await Navigation.PushModalAsync(page);
                }
                else
                {
                    await Navigation.PopModalAsync();
                }
            }
            finally
            {
                toggle.IsEnabled = true;
            }
        };
        var stage = new Grid { HeightRequest = source == null ? 320 : -1, IsClippedToBounds = true };
        stage.Add(viewport);
        _picker.HorizontalOptions = LayoutOptions.Start;
        _picker.VerticalOptions = LayoutOptions.Start;
        _picker.Margin = 10;
        _picker.BackgroundColor = Colors.White;
        _picker.TextColor = Color.FromArgb("#172554");
        stage.Add(_picker);
        toggle.HorizontalOptions = LayoutOptions.End;
        toggle.VerticalOptions = LayoutOptions.Start;
        toggle.Margin = 10;
        stage.Add(toggle);
        stage.Add(new VerticalStackLayout
        {
            HorizontalOptions = LayoutOptions.End,
            VerticalOptions = LayoutOptions.End,
            Margin = 10,
            Spacing = 6,
            Children = { _plus, _minus, recenter }
        });

        var refresh = Ui.Button("Find my location", "location", async () =>
        {
            if (source != null)
            {
                await Navigation.PopModalAsync();
            }

            await locate();
        });
        refresh.Text = string.Empty;
        StyleControl(refresh, "Find my location");
        var maps = new Button
        {
            Text = "Open in Maps",
            BackgroundColor = Color.FromArgb("#245bd6"),
            TextColor = Colors.White,
            HeightRequest = 46,
            CornerRadius = 12,
            Padding = new Thickness(12, 0)
        };
        maps.Clicked += async (_, _) => await open();
        _level.TextColor = Color.FromArgb("#172554");
        _level.FontSize = 12;
        stage.Add(new VerticalStackLayout
        {
            HorizontalOptions = LayoutOptions.Start,
            VerticalOptions = LayoutOptions.End,
            Margin = new Thickness(10, 0, 68, 10),
            Spacing = 6,
            Children =
            {
                new Border
                {
                    BackgroundColor = Colors.White,
                    HorizontalOptions = LayoutOptions.Start,
                    StrokeShape = new Microsoft.Maui.Controls.Shapes.RoundRectangle { CornerRadius = 14 },
                    Padding = new Thickness(10, 4),
                    Content = _level
                },
                new HorizontalStackLayout { Spacing = 6, Children = { refresh, maps } }
            }
        });
        var panel = new Grid { RowSpacing = 6 };
        panel.RowDefinitions.Add(new RowDefinition(source == null ? GridLength.Auto : GridLength.Star));
        panel.RowDefinitions.Add(new RowDefinition(GridLength.Auto));
        panel.Add(stage);
        panel.Add(Ui.Stack(_error, _retry, _credit, _center), 0, 1);
        Content = panel;
        Loaded += LoadProviders;
        Unloaded += (_, _) => _frame++;
    }

#if ANDROID
    private Point _start;
    private double _span;

    private void OnMapTouch(object? sender, Android.Views.View.TouchEventArgs args)
    {
        if (sender is not Android.Views.View view || args.Event is not { } touch)
        {
            return;
        }

        args.Handled = true;
        var action = touch.ActionMasked;
        if (action == MotionEventActions.Down)
        {
            view.Parent?.RequestDisallowInterceptTouchEvent(true);
            _start = new Point(touch.GetX(), touch.GetY());
            _span = 0;
        }
        else if (action == MotionEventActions.Up || action == MotionEventActions.Cancel)
        {
            view.Parent?.RequestDisallowInterceptTouchEvent(false);
            FinishGesture(action == MotionEventActions.Up);
        }
        else if (touch.PointerCount == 2 && action is MotionEventActions.PointerDown or MotionEventActions.Move)
        {
            var dx = touch.GetX(0) - touch.GetX(1);
            var dy = touch.GetY(0) - touch.GetY(1);
            var distance = Math.Sqrt(dx * dx + dy * dy);
            if (!_pinching)
            {
                BeginPinch((touch.GetX(0) + touch.GetX(1)) / (2.0 * view.Width),
                    (touch.GetY(0) + touch.GetY(1)) / (2.0 * view.Height));
                _span = Math.Max(1, distance);
            }

            _map.Scale = Math.Clamp(distance / _span, 0.25, 4);
        }
        else if (action == MotionEventActions.Move && !_pinching)
        {
            _map.TranslationX = (touch.GetX() - _start.X) * _map.Width / view.Width;
            _map.TranslationY = (touch.GetY() - _start.Y) * _map.Height / view.Height;
        }
    }
#else
    private void OnPan(object? sender, PanUpdatedEventArgs args)
    {
        if (_pinching)
        {
            return;
        }

        if (args.StatusType == GestureStatus.Running)
        {
            _map.TranslationX = args.TotalX;
            _map.TranslationY = args.TotalY;
        }
        else if (args.StatusType is GestureStatus.Completed or GestureStatus.Canceled)
        {
            FinishGesture(args.StatusType == GestureStatus.Completed);
        }
    }

    private void OnPinch(object? sender, PinchGestureUpdatedEventArgs args)
    {
        if (args.Status == GestureStatus.Started)
        {
            BeginPinch(args.ScaleOrigin.X, args.ScaleOrigin.Y);
        }
        else if (args.Status == GestureStatus.Running)
        {
            _map.Scale = Math.Clamp(_map.Scale * args.Scale, 0.25, 4);
        }
        else
        {
            FinishGesture(args.Status == GestureStatus.Completed);
        }
    }
#endif

    private void BeginPinch(double x, double y)
    {
        _pinching = true;
        _map.TranslationX = _map.TranslationY = 0;
        _map.AnchorX = x;
        _map.AnchorY = y;
    }

    private void FinishGesture(bool commit)
    {
        var next = Math.Clamp(_zoom + (int)Math.Round(Math.Log2(_map.Scale)), 3, 19);
        var world = 256 << _zoom;
        var shift = 1.0 / world - 1.0 / (256 << next);
        var dx = (_map.AnchorX - 0.5) * _map.Width * shift - _map.TranslationX / world;
        var dy = (_map.AnchorY - 0.5) * _map.Height * shift - _map.TranslationY / world;
        _map.Scale = 1;
        _map.TranslationX = _map.TranslationY = 0;
        _pinching = false;
        if (commit && (next != _zoom || Math.Abs(dx) * world > 3 || Math.Abs(dy) * world > 3))
        {
            _x = (_x + dx + 1) % 1;
            _y = Math.Clamp(_y + dy, 0, 1);
            _zoom = next;
            Draw();
        }
    }

    private async void LoadProviders(object? sender, EventArgs args)
    {
        Loaded -= LoadProviders;
        await using var stream = await FileSystem.OpenAppPackageFileAsync("map-providers.json");
        using var config = await JsonDocument.ParseAsync(stream);
        foreach (var (key, name) in new[] { ("googleMapsUrl", "Google Maps"), ("azureMapsUrl", "Azure Maps") })
        {
            if (config.RootElement.TryGetProperty(key, out var value) &&
                Uri.TryCreate(value.GetString(), UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps)
            {
                _providers.Add(name, uri);
                _picker.Items.Add(name);
                _picker.IsVisible = true;
                if (name == _initialProvider)
                {
                    _picker.SelectedItem = name;
                }
            }
        }
    }

    private void Draw()
    {
        var width = (int)Math.Round(_map.Width);
        var height = (int)Math.Round(_map.Height);
        if (height <= 0 || width <= 0 || _picker.SelectedItem is not string name)
        {
            return;
        }

        _frame++;
        _map.Clear();
        _minus.IsEnabled = _zoom > 3;
        _plus.IsEnabled = _zoom < 19;
        _error.IsVisible = _retry.IsVisible = false;
        _level.Text = $"Zoom {_zoom}";
        var lon = (_x * 360 - 180).ToString("F6", CultureInfo.InvariantCulture);
        var lat = (Math.Atan(Math.Sinh(Math.PI * (1 - 2 * _y))) * 180 / Math.PI).ToString("F6", CultureInfo.InvariantCulture);
        _center.Text = $"Center: {lat}, {lon}";
        var endpoint = _providers[name];
        _credit.IsVisible = endpoint == null;
        if (endpoint == null)
        {
            var count = 1 << _zoom;
            var left = (int)Math.Round(_x * count * 256 - width / 2.0);
            var top = (int)Math.Round(_y * count * 256 - height / 2.0);
            for (var i = (int)Math.Floor(left / 256.0); i * 256 < left + width; i++)
            {
                for (var j = Math.Max(0, (int)Math.Floor(top / 256.0)); j < count && j * 256 < top + height; j++)
                {
                    var path = $"{_zoom}/{(i + count) % count}/{j}.png";
                    AddImage("https://tile.openstreetmap.org/" + path, new Rect(i * 256 - left, j * 256 - top, 256, 256), path);
                }
            }
        }
        else
        {
            var levels = Math.Clamp((int)Math.Ceiling(Math.Log2(Math.Max(width, height) / 640.0)), 0, _zoom);
            var parameters = name == "Google Maps"
                ? $"center={lat},{lon}&zoom={_zoom - levels}&size={width >> levels}x{height >> levels}&scale=2"
                : $"api-version=2024-04-01&tilesetId=microsoft.base.road&center={lon},{lat}&zoom={_zoom - 1}&width={width}&height={height}";
            AddImage(endpoint.AbsoluteUri + (endpoint.Query.Length == 0 ? "?" : "&") + parameters, new Rect(0, 0, width, height));
        }

        var delta = _originX - _x;
        var dx = (delta - Math.Round(delta)) * (256 << _zoom);
        var dy = (_originY - _y) * (256 << _zoom);
        if (Math.Abs(dx) > width / 2 + 10 || Math.Abs(dy) > height / 2 + 10)
        {
            return;
        }

        var pin = new BoxView { CornerRadius = 10, Color = Color.FromArgb("#245be0"), InputTransparent = true };
        AbsoluteLayout.SetLayoutBounds(pin, new Rect(width / 2.0 + dx - 9, height / 2.0 + dy - 9, 18, 18));
        _map.Add(pin);
    }

    private async void AddImage(string url, Rect bounds, string? tile = null)
    {
        var frame = _frame;
        var image = new Image { Aspect = Aspect.Fill, InputTransparent = true };
        AbsoluteLayout.SetLayoutBounds(image, bounds);
        _map.Add(image);
        try
        {
            var path = Path.Combine(FileSystem.CacheDirectory, "osm-" + tile?.Replace('/', '-'));
            byte[] data;
            if (tile != null && File.GetLastWriteTimeUtc(path) > DateTime.UtcNow.AddDays(-7))
            {
                data = await File.ReadAllBytesAsync(path);
            }
            else
            {
                using var request = new HttpRequestMessage(HttpMethod.Get, url);
                request.Headers.UserAgent.ParseAdd("ClassifiedAds-MAUI/1.0");
                using var response = await Client.SendAsync(request);
                response.EnsureSuccessStatusCode();
                data = await response.Content.ReadAsByteArrayAsync();
                if (tile != null)
                {
                    await File.WriteAllBytesAsync(path, data);
                }
            }

            if (frame == _frame)
            {
                image.Source = ImageSource.FromStream(() => new MemoryStream(data));
            }
        }
        catch (Exception)
        {
            if (frame == _frame)
            {
                _error.IsVisible = _retry.IsVisible = true;
            }
        }
    }
}
