using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class LocationPlaygroundView : ContentView
{
    private readonly Button _find;
    private readonly Button _open;
    private readonly Label _status = Ui.Text(string.Empty);
    private readonly ContentView _map = new();
    private readonly Label _point = Ui.Text(string.Empty);
    private readonly CancellationTokenSource _lifetime = new();
    private Location? _location;
    private string _coordinates = string.Empty;

    public LocationPlaygroundView(Button back)
    {
        _find = Ui.Button("Find my location", "location", FindAsync);
        _find.BackgroundColor = Color.FromArgb("#e0e7ff");
        _find.BorderColor = Color.FromArgb("#a5b4fc");
        _point.FontFamily = "OpenSansSemibold";
        _open = Ui.Button("Open in Maps", "location", OpenAsync);
        _open.IsVisible = _point.IsVisible = _status.IsVisible = false;
        Content = Ui.Stack(
            Ui.ScreenHeader("Location", back),
            Ui.Text("Show your current position on the map. Location is checked only when you request it."),
            _find, _status, _point, _map, _open);
        Unloaded += (_, _) => _lifetime.Cancel();
    }

    private async Task FindAsync()
    {
        _find.IsEnabled = false;
        _point.IsVisible = _open.IsVisible = false;
        _map.Content = null;
        _status.IsVisible = true;
        _status.Text = "Finding your location...";
        try
        {
            if (await Permissions.RequestAsync<Permissions.LocationWhenInUse>() != PermissionStatus.Granted)
            {
                _status.Text = "Allow location access in Settings and try again.";
                return;
            }

            var request = new GeolocationRequest(GeolocationAccuracy.High, TimeSpan.FromSeconds(20));
            _location = await Geolocation.Default.GetLocationAsync(request, _lifetime.Token);
            if (_location == null)
            {
                _status.Text = "Location unavailable. Try again.";
                return;
            }

            _status.Text = _location.Accuracy is double accuracy ? $"Accuracy: {accuracy:F0} m" : "Location found";
            _coordinates = FormattableString.Invariant($"{_location.Latitude:F6},{_location.Longitude:F6}");
            _point.Text = FormattableString.Invariant($"Latitude     {_location.Latitude:F6}\nLongitude  {_location.Longitude:F6}");
            _map.Content = Ui.Stack(new LocationMapView(_location), Ui.Text("Drag to pan or pinch to zoom. The marker stays at your location."));
            _point.IsVisible = _open.IsVisible = true;
        }
        catch (FeatureNotEnabledException)
        {
            _status.Text = "Enable location services and try again.";
        }
        catch (Exception)
        {
            _status.Text = "Location unavailable. Check your device settings and try again.";
        }
        finally
        {
            _find.IsEnabled = true;
        }
    }

    private async Task OpenAsync()
    {
        if (_location == null)
        {
            return;
        }

        try
        {
            if (await Map.Default.TryOpenAsync(_location, new MapLaunchOptions { Name = "Current location" }))
            {
                return;
            }

            if (await Launcher.Default.TryOpenAsync(new Uri("https://www.google.com/maps/search/?api=1&query=" + Uri.EscapeDataString(_coordinates))))
            {
                return;
            }
        }
        catch (Exception)
        {
            // No installed handler accepted the map request.
        }

        _status.Text = "No map app or browser available.";
    }
}
