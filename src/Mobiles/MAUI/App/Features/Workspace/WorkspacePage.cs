using ClassifiedAds.Mobile.Features.Admin;
using ClassifiedAds.Mobile.Features.AuditLogs;
using ClassifiedAds.Mobile.Features.ConfigurationGroups;
using ClassifiedAds.Mobile.Features.Files;
using ClassifiedAds.Mobile.Features.Notifications;
using ClassifiedAds.Mobile.Features.Products;
using ClassifiedAds.Mobile.Features.Roles;
using ClassifiedAds.Mobile.Features.Users;
using ClassifiedAds.Mobile.Shared;
using Microsoft.Maui.Controls.Shapes;
using System.Globalization;

namespace ClassifiedAds.Mobile.Features.Workspace;

public sealed class WorkspacePage : ContentPage
{
    private static readonly TimeSpan UnreadCountInterval = TimeSpan.FromSeconds(30);

    private AppServices services = new();
    private readonly Grid _footer = new()
    {
        ColumnDefinitions = { new(GridLength.Star), new(GridLength.Star), new(GridLength.Star), new(GridLength.Star) },
        ColumnSpacing = 0,
    };
    private readonly Grid _drawer = new() { IsVisible = false };
    private readonly Grid _drawerPanel = new()
    {
        RowDefinitions = { new(GridLength.Auto), new(GridLength.Star), new(GridLength.Auto) },
        RowSpacing = 12,
        Padding = 16,
        HorizontalOptions = LayoutOptions.Start,
    };
    private readonly ContentView body = new();
    private readonly Toast toast = new();
    private readonly VerticalStackLayout header = Ui.Stack();
    private readonly Dictionary<string, Button> navigationButtons = new();
    private Label clock = Ui.Text("");
    private IDispatcherTimer? timer;
    private readonly IDispatcherTimer _restoreBars;
    private bool _barsHidden;
    private bool initialized;
    private readonly Label _unreadBadgeText = new()
    {
        TextColor = Colors.White,
        FontSize = 12,
    };
    private readonly Border _unreadBadge = new()
    {
        BackgroundColor = Color.FromArgb("#b91c1c"),
        StrokeThickness = 0,
        StrokeShape = new RoundRectangle { CornerRadius = 10 },
        Padding = new Thickness(4, 1),
        Margin = new Thickness(0, 4, 4, 0),
        HorizontalOptions = LayoutOptions.End,
        VerticalOptions = LayoutOptions.Start,
        InputTransparent = true,
        IsVisible = false,
    };
    private readonly NotificationRefreshStatus _refreshStatus = new();
    private DateTime _lastInboxRefresh;
    private CancellationTokenSource? _unreadRequest;

    private async Task RefreshUnread(bool fromTimer = false)
    {
        if (!services.SignedIn || (fromTimer && _unreadRequest != null))
        {
            return;
        }

        using var request = new CancellationTokenSource();
        _unreadRequest?.Cancel();
        _unreadRequest = request;
        _lastInboxRefresh = DateTime.UtcNow;
        _refreshStatus.Start();
        try
        {
            var result = await services.Api.Get<System.Text.Json.JsonElement>("notifications/unread-count", request.Token);
            if (services.SignedIn && !request.IsCancellationRequested)
            {
                var count = result.GetProperty("unreadCount").GetInt32();
                _unreadBadgeText.Text = count > 99 ? "99+" : count.ToString();
                _unreadBadge.IsVisible = count > 0;
                _refreshStatus.Finish(success: true);
                SemanticProperties.SetDescription(_unreadBadgeText, $"{count} unread notifications");
            }
        }
        catch
        {
            if (services.SignedIn && !request.IsCancellationRequested)
            {
                _refreshStatus.Finish(success: false);
            }
        }
        finally
        {
            if (_unreadRequest == request)
            {
                _unreadRequest = null;
            }
        }
    }

    private bool _changingSession;
    private string authenticationError = "";
    public WorkspacePage()
    {
        Resources["FloatingActionsVisible"] = true;
        _restoreBars = Dispatcher.CreateTimer();
        _restoreBars.IsRepeating = false;
        _restoreBars.Interval = TimeSpan.FromMilliseconds(900);
        _restoreBars.Tick += (_, _) => ShowBars();
        body.DescendantAdded += (_, args) =>
        {
            if (args.Element is ScrollView scroll)
            {
                scroll.Scrolled += OnBodyScrolled;
                if (scroll.Content != null && !InsideDevicePlayground(scroll))
                {
                    scroll.Content.SetDynamicResource(View.MarginProperty, "WorkspacePadding");
                }
            }
            else if (args.Element is DevicePlayground playground)
            {
                playground.SetDynamicResource(View.MarginProperty, "WorkspacePadding");
            }
            else if (args.Element is CollectionView list)
            {
                list.Scrolled += OnListScrolled;
            }
        };
        body.DescendantRemoved += (_, args) =>
        {
            if (args.Element is ScrollView scroll)
            {
                scroll.Scrolled -= OnBodyScrolled;
            }
            else if (args.Element is CollectionView list)
            {
                list.Scrolled -= OnListScrolled;
            }
        };
        header.IsClippedToBounds = true;
        _footer.IsClippedToBounds = true;
        _unreadBadge.Content = _unreadBadgeText;
        this.SetAppThemeColor(BackgroundColorProperty, Color.FromArgb("#f3f6fb"), Color.FromArgb("#0b1220"));
        var grid = new Grid { IsClippedToBounds = true };
        header.VerticalOptions = LayoutOptions.Start;
        header.Padding = new Thickness(16, 8, 16, 0);
        header.SetAppThemeColor(BackgroundColorProperty, Color.FromArgb("#f3f6fb"), Color.FromArgb("#0b1220"));
        _footer.VerticalOptions = LayoutOptions.End;
        _footer.SetAppThemeColor(BackgroundColorProperty, Colors.White, Color.FromArgb("#111827"));
        header.SizeChanged += UpdateInsets;
        _footer.SizeChanged += UpdateInsets;
        body.Margin = new Thickness(16, 0);
        grid.Add(body);
        grid.Add(header);
        grid.Add(_footer);
        var overlay = new Grid();
        overlay.Add(grid);
        overlay.Add(toast);
        overlay.Add(_drawer);
        var scrim = new BoxView { Color = Color.FromArgb("#80000000") };
        var dismissMenu = new TapGestureRecognizer();
        dismissMenu.Tapped += (_, _) => SetMenu(false);
        scrim.GestureRecognizers.Add(dismissMenu);
        _drawer.Add(scrim);

        _drawerPanel.SetAppThemeColor(BackgroundColorProperty, Colors.White, Color.FromArgb("#0b1220"));
        _drawer.Add(_drawerPanel);
        _drawer.SizeChanged += (_, _) => _drawerPanel.WidthRequest = Math.Min(320, _drawer.Width * .84);
        Content = overlay;
        services.Push.Opened += async () => await OpenPush();
        services.Push.Received += () =>
        {
            ShowToast("You have a new notification.");
            _ = RefreshUnread();
        };
        services.SessionExpired += PromptSignIn;
        services.MessageReceived += ShowToast;
        Loaded += async (_, _) =>
        {
            if (initialized)
            {
                return;
            }

            initialized = true;
            try
            {
                services.Push.Initialize();
                await services.Restore();
            }
            catch (Exception ex)
            {
                await Dialog.Message("Session", ex.Message);
            }

            Build();
        };
    }

    protected override void OnAppearing()
    {
        base.OnAppearing();
        timer ??= Dispatcher.CreateTimer();
        timer.Interval = TimeSpan.FromSeconds(1);
        timer.Tick -= Tick;
        timer.Tick += Tick;
        timer.Start();
        Tick(null, EventArgs.Empty);
        services.StartNotifications();
        _ = SyncPush();
    }

    private static bool InsideDevicePlayground(Element view)
    {
        for (var parent = view.Parent; parent != null; parent = parent.Parent)
        {
            if (parent is DevicePlayground)
            {
                return true;
            }
        }

        return false;
    }

    private void UpdateInsets(object? sender, EventArgs args)
    {
        var top = Math.Max(0, header.Height) + 12;
        var bottom = (_footer.IsVisible ? Math.Max(0, _footer.Height) : 0) + 12;
        Resources["WorkspacePadding"] = new Thickness(0, top, 0, bottom);
        Resources["CreateButtonMargin"] = new Thickness(0, 0, 0, bottom + 4);
    }

    private void OnListScrolled(object? sender, ItemsViewScrolledEventArgs args)
    {
        if (args.VerticalDelta != 0)
        {
            HideBars();
        }
    }

    private void OnBodyScrolled(object? sender, ScrolledEventArgs args)
    {
        if (sender is ScrollView scroll && args.ScrollY > 0 && scroll.ContentSize.Height > scroll.Height)
        {
            HideBars();
        }
    }

    private void HideBars()
    {
        if (!services.SignedIn || !string.IsNullOrEmpty(authenticationError))
        {
            return;
        }

        _restoreBars.Stop();
        _restoreBars.Start();
        if (!_barsHidden)
        {
            _barsHidden = true;
            Resources["FloatingActionsVisible"] = false;
            _ = header.TranslateToAsync(0, -header.Height, 180);
            _ = _footer.TranslateToAsync(0, _footer.Height, 180);
        }
    }

    private void ShowBars()
    {
        if (_barsHidden)
        {
            _barsHidden = false;
            Resources["FloatingActionsVisible"] = true;
            _ = header.TranslateToAsync(0, 0, 180);
            _ = _footer.TranslateToAsync(0, 0, 180);
        }
    }

    protected override void OnDisappearing()
    {
        _restoreBars.Stop();
        ShowBars();
        timer?.Stop();
        _unreadRequest?.Cancel();
        base.OnDisappearing();
    }

    public async Task Pause()
    {
        timer?.Stop();
        _unreadRequest?.Cancel();
        if (services.LockSession())
        {
            toast.IsVisible = false;
            while (Navigation.ModalStack.LastOrDefault() is Dialog dialog)
            {
                await dialog.Close();
            }
            Build();
        }
        await services.StopNotifications();
    }

    public void Resume()
    {
        timer?.Start();
        _ = RefreshUnread();
        services.StartNotifications();
        _ = SyncPush();
    }

    private async Task RegisterDevice()
    {
        try
        {
            const string key = "classifiedads.installation";
            var identifier = Preferences.Default.Get(key, string.Empty);
            if (string.IsNullOrEmpty(identifier))
            {
                identifier = Guid.NewGuid().ToString();
                Preferences.Default.Set(key, identifier);
            }

            await services.Api.Write("me/devices", HttpMethod.Post, new
            {
                DeviceIdentifier = identifier,
                DeviceName = DeviceInfo.Current.Model,
                DeviceType = "Mobile",
                OperatingSystem = DeviceInfo.Current.Platform.ToString(),
                ApplicationName = ".NET MAUI",
            });
        }
        catch (Exception)
        {
            System.Diagnostics.Debug.WriteLine("Device registration unavailable.");
        }
    }

    private async Task SyncPush()
    {
        try
        {
            await services.Push.Sync();
            await OpenPush();
        }
        catch
        {
            // Retry when the app resumes or notifications are enabled again.
        }
    }

    private async Task OpenPush()
    {
        var section = await services.Push.Consume();
        if (section != null && services.SignedIn)
        {
            await ShowNotificationInbox();
        }
    }

    private Task ShowNotificationInbox()
    {
        Notifications();
        return Task.CompletedTask;
    }

    private void Tick(object? sender, EventArgs e)
    {
        clock.Text = ".NET MAUI \u00b7 " + DateTime.Now.ToString("M/d/yyyy, h:mm:ss tt", CultureInfo.GetCultureInfo("en-US"));
        if (DateTime.UtcNow - _lastInboxRefresh >= UnreadCountInterval)
        {
            _ = RefreshUnread(fromTimer: true);
        }
    }

    protected override bool OnBackButtonPressed()
    {
        if (_drawer.IsVisible)
        {
            SetMenu(false);
            return true;
        }

        if (body.Content is AdminView admin && admin.CloseDevicePlayground())
        {
            return true;
        }

        return base.OnBackButtonPressed();
    }

    private static readonly Dictionary<string, string> RequiredPermissions = new()
    {
        ["Configuration Groups"] = PermissionKeys.GetConfigurationEntries,
        ["Files"] = PermissionKeys.GetFiles,
        ["Users"] = PermissionKeys.GetUsers,
        ["Roles"] = PermissionKeys.GetRoles,
        ["Products"] = PermissionKeys.GetProducts,
        ["Audit logs"] = PermissionKeys.GetAuditLogs,
    };

    private int _menuRequest;

    private async Task LoadMenuPermissions(int request)
    {
        HashSet<string> grants = new();
        try
        {
            var result = await services.Api.Get<System.Text.Json.JsonElement[]>("me/permissions");
            foreach (var grant in result)
            {
                if (grant.GetProperty("key").GetString() is string key)
                {
                    grants.Add(key);
                }
            }
        }
        catch (Exception)
        {
            if (_menuRequest == request)
            {
                ShowToast("Unable to load permissions. Reopen the menu to retry.");
            }
        }

        if (_menuRequest == request && services.SignedIn)
        {
            foreach (var (name, button) in navigationButtons)
            {
                button.IsVisible = !RequiredPermissions.TryGetValue(name, out var key) || grants.Contains(key);
            }
        }
    }

    private void SetMenu(bool open)
    {
        _menuRequest++;
        _drawer.IsVisible = open;
        if (open)
        {
            _ = LoadMenuPermissions(_menuRequest);
        }
        AutomationProperties.SetExcludedWithChildren(header, open);
        AutomationProperties.SetExcludedWithChildren(body, open);
        AutomationProperties.SetExcludedWithChildren(_footer, open);
    }

    private void PromptSignIn() => StartSignIn(false);

    private void StartSignIn(bool reauthenticate)
    {
        Dispatcher.Dispatch(async () =>
        {
            if (_changingSession || !services.SignedIn)
            {
                return;
            }

            _changingSession = true;
            try
            {
                if (!reauthenticate)
                {
                    var prompt = new Dialog("Session expired", () => Task.FromResult(true), accept: "Sign in");
                    prompt.Body.Add(Ui.Text("Sign in again to continue."));
                    if (!await prompt.Show() || !services.SignedIn)
                    {
                        return;
                    }
                }

                while (Navigation.ModalStack.LastOrDefault() is Dialog dialog)
                {
                    await dialog.Close();
                }

                SetMenu(false);
                _unreadRequest?.Cancel();
                _unreadBadge.IsVisible = false;
                _refreshStatus.Reset();
                authenticationError = "";
                await services.StopNotifications();
                await services.Login(reauthenticate);
                Build();
            }
            catch (Exception ex)
            {
                authenticationError = ex.Message;
                Build();
            }
            finally
            {
                _changingSession = false;
            }
        });
    }

    private void Build()
    {
        SetMenu(false);
        _drawerPanel.Clear();
        header.Clear();
        navigationButtons.Clear();
        var title = Ui.Text("CLASSIFIED ADS (.NET MAUI)", true);
        title.FontSize = 16;
        title.VerticalOptions = LayoutOptions.Center;
        var titleBar = new Grid
        {
            ColumnDefinitions = { new(GridLength.Star), new(GridLength.Auto) },
            ColumnSpacing = 6
        };
        titleBar.Add(title);
        _footer.IsVisible = services.SignedIn;
        UpdateInsets(this, EventArgs.Empty);
        _footer.Clear();
        if (services.SignedIn)
        {
            _ = RefreshUnread();
        }
        var themeButton = Ui.Button("Theme", "theme", Theme);
        themeButton.Text = string.Empty;
        themeButton.WidthRequest = 48;
        themeButton.HeightRequest = 48;
        themeButton.Padding = 12;
        titleBar.Add(themeButton, 1);
        header.Add(titleBar);
        if (!string.IsNullOrEmpty(authenticationError))
        {
            var error = Ui.Text(authenticationError);
            error.FontSize = 14;
            var dismiss = Ui.Button("Dismiss error", "close", () =>
            {
                authenticationError = "";
                Build();
                return Task.CompletedTask;
            });
            dismiss.Text = string.Empty;
            dismiss.WidthRequest = 48;
            var errorRow = new Grid
            {
                ColumnDefinitions = { new ColumnDefinition(GridLength.Star), new ColumnDefinition(GridLength.Auto) },
                ColumnSpacing = 8
            };
            errorRow.Add(error);
            errorRow.Add(dismiss, 1);
            header.Add(Ui.Card(errorRow));
        }
        if (!services.SignedIn)
        {
            var signedOut = Ui.Stack();
            if (services.BiometricEnabled)
            {
                var heading = Ui.Text("Workspace locked", true);
                heading.FontSize = 24;
                signedOut.Add(heading);
                signedOut.Add(Ui.Button("Unlock with biometrics", "lock", () => BiometricAction(services.UnlockSession)));
            }
            if (!services.BiometricEnabled)
            {
                var heading = Ui.Text("Your workspace, anywhere.", true);
                heading.FontSize = 24;
                signedOut.Add(heading);
            }
            signedOut.Add(Ui.Stack(Ui.Button("Sign in", "lock", async () =>
                {
                    await services.Login();
                    Build();
                }), Ui.Button("Server settings", "configuration", Settings)));
            body.Content = new ScrollView { Content = signedOut };
            return;
        }

        var navigation = new VerticalStackLayout
        {
            Spacing = 8
        };
        navigation.Add(Ui.Button("Home", "home", () =>
        {
            Home();
            return Task.CompletedTask;
        }));
        navigation.Add(Ui.Button("Products", "products", () => Navigate(new ProductsView(services))));
        navigation.Add(Ui.Button("Files", "files", () => Navigate(new FilesView(services))));
        navigation.Add(Ui.Button("Users", "users", () => Navigate(new UsersView(services))));
        navigation.Add(Ui.Button("Roles", "roles", () => Navigate(new RolesView(services))));
        navigation.Add(Ui.Button("Configuration Groups", "configuration", () => Navigate(new ConfigurationEntriesView(services))));
        navigation.Add(Ui.Button("Audit logs", "history", () => Navigate(new AuditLogsView(services))));
        navigation.Add(Ui.Button("Admin", "configuration", () => Navigate(CreateAdmin())));
        foreach (var button in navigation.Children.OfType<Button>())
        {
            button.IsVisible = !RequiredPermissions.ContainsKey(button.Text);
            navigationButtons.Add(button.Text, button);
        }
        var close = Ui.Button("Close menu", "close", () =>
        {
            SetMenu(false);
            return Task.CompletedTask;
        });
        close.Text = string.Empty;
        close.WidthRequest = 48;
        close.Padding = 12;
        var drawerHeading = new Grid { ColumnDefinitions = { new(GridLength.Star), new(GridLength.Auto) } };
        var label = Ui.Text("Menu", true);
        label.VerticalOptions = LayoutOptions.Center;
        drawerHeading.Add(label);
        drawerHeading.Add(close, 1);
        _drawerPanel.Add(drawerHeading);
        _drawerPanel.Add(new ScrollView { Content = navigation }, 0, 1);
        _drawerPanel.Add(Ui.Button("Sign out", "logout", async () =>
        {
            SetMenu(false);
            if (!await Dialog.Confirm("Sign out of Classified Ads?"))
            {
                return;
            }

            try
            {
                _changingSession = true;
                await services.Logout();
                _refreshStatus.Reset();
            }
            finally
            {
                _changingSession = false;
                Build();
            }
        }, danger: true), 0, 2);
        Home();
        _ = RegisterDevice();
        services.StartNotifications();
        _ = SyncPush();
    }

    private async Task BiometricAction(Func<Task> action)
    {
        authenticationError = "";
        try
        {
            await action();
        }
        catch
        {
            authenticationError = "Biometric authentication did not complete. Try again or sign in with Identity Server.";
        }
        Build();
    }

    private Task Navigate(View view)
    {
        SelectNavigation(view switch
        {
            ProductsView => "Products",
            FilesView => "Files",
            UsersView => "Users",
            RolesView => "Roles",
            ConfigurationEntriesView => "Configuration Groups",
            AuditLogsView => "Audit logs",
            ClassifiedAds.Mobile.Features.Admin.AdminView => "Admin",
            _ => "Home"
        });
        body.Content = view;
        return Task.CompletedTask;
    }

    private void SelectNavigation(string title)
    {
        SetMenu(false);
        RenderFooter(title);
        foreach (var (name, button) in navigationButtons)
        {
            var selected = name == title;
            button.BackgroundColor = Color.FromArgb(selected ? "#e0e7ff" : "#e2e8f0");
            button.BorderColor = selected ? Ui.Primary : Colors.Transparent;
            button.TextColor = selected ? Ui.Primary : Color.FromArgb("#334155");
            SemanticProperties.SetHint(button, selected ? "Current page" : "Open " + name);
        }
    }

    private void RenderFooter(string title)
    {
        _footer.Clear();
        var active = title is "Home" or "Admin" or "Notifications" ? title : "Menu";
        AddAction("Home", "M3,11 L12,3 21,11 M5,10 L5,21 10,21 10,15 14,15 14,21 19,21 19,10", Home);
        AddAction("Admin", "M4,6 H20 M4,12 H20 M4,18 H20 M8,3 V9 M16,9 V15 M10,15 V21",
            () => _ = Navigate(CreateAdmin()));
        AddAction("Notifications", "M5,17 L7,14 V8 Q12,-1 17,8 V14 L19,17 Z M10,20 Q12,23 14,20", Notifications);
        AddAction("Menu", "M2,5 H22 M2,12 H22 M2,19 H22", () => SetMenu(true));

        void AddAction(string name, string path, Action activate)
        {
            var selected = name == active;
            var light = Color.FromArgb(selected ? "#1463d6" : "#1e293b");
            var dark = Color.FromArgb(selected ? "#87baff" : "#f1f5f9");
            var item = new Grid { MinimumHeightRequest = 64 };
            var stripe = new BoxView
            {
                HeightRequest = selected ? 3 : 1,
                VerticalOptions = LayoutOptions.Start,
                Margin = new Thickness(selected ? 5 : 0, 0),
            };
            stripe.SetAppThemeColor(BoxView.ColorProperty, selected ? light : Color.FromArgb("#e2e8f0"), selected ? dark : Color.FromArgb("#334155"));
            item.Add(stripe);
            var icon = new Microsoft.Maui.Controls.Shapes.Path
            {
                Data = (Geometry)new PathGeometryConverter().ConvertFromInvariantString(path)!,
                StrokeThickness = 2,
                StrokeLineJoin = PenLineJoin.Round,
                StrokeLineCap = PenLineCap.Round,
                WidthRequest = 25,
                HeightRequest = 25,
                HorizontalOptions = LayoutOptions.Center,
            };
            icon.SetAppTheme(Shape.StrokeProperty, new SolidColorBrush(light), new SolidColorBrush(dark));
            var label = new Label
            {
                Text = name,
                FontSize = 11,
                FontFamily = "OpenSansSemibold",
                HorizontalTextAlignment = TextAlignment.Center,
            };
            label.SetAppThemeColor(Label.TextColorProperty, light, dark);
            var visual = new VerticalStackLayout { Spacing = 4, VerticalOptions = LayoutOptions.Center, Children = { icon, label } };
            AutomationProperties.SetExcludedWithChildren(visual, true);
            item.Add(visual);
            var button = new Button { BackgroundColor = Colors.Transparent, Padding = 0, BorderWidth = 0 };
            SemanticProperties.SetDescription(button, name == "Menu" ? "Open menu" : name);
            SemanticProperties.SetHint(button, selected ? "Current page" : "Open " + name);
            button.Clicked += (_, _) => activate();
            item.Add(button);
            if (name == "Notifications")
            {
                if (_unreadBadge.Parent is Layout previous)
                {
                    previous.Remove(_unreadBadge);
                }
                item.Add(_unreadBadge);
            }
            _footer.Add(item, _footer.Children.Count);
        }
    }

    private void Home()
    {
        SelectNavigation("Home");
        clock = Ui.Text("");
        Tick(null, EventArgs.Empty);
        var home = Ui.Stack();
        home.Spacing = 12;
        var welcome = Ui.Text("Welcome to Classified Ads", true);
        welcome.FontSize = 16;
        var welcomeContent = Ui.Stack(welcome, clock, Ui.Text("Developed by Phong Nguyen \u00b7 @phongnguyend"),
            Ui.Button("Practical.CleanArchitecture", "link", async () => await Launcher.OpenAsync("https://github.com/phongnguyend/Practical.CleanArchitecture")));
        welcomeContent.Spacing = 6;
        home.Add(Ui.Card(welcomeContent));
        if (services.BiometricAvailable || services.BiometricEnabled)
        {
            home.Add(Ui.Button(services.BiometricEnabled ? "Disable biometric login" : "Enable biometric login", "lock", () => BiometricAction(async () =>
            {
                if (services.BiometricEnabled)
                {
                    await services.DisableBiometrics();
                }
                else
                {
                    await services.EnableBiometrics();
                }
            })));
        }
        if (services.BiometricEnabled)
        {
            home.Add(Ui.Button("Lock app", "lock", async () =>
            {
                services.LockSession();
                await services.StopNotifications();
                Build();
            }));
        }
        body.Content = new ScrollView
        {
            Content = home
        };
    }

    private void Notifications()
    {
        SelectNavigation("Notifications");
        body.Content = new ScrollView
        {
            Content = new NotificationInbox(services, () => RefreshUnread())
        };
    }

    private async void ShowToast(string message)
    {
        if (services.SignedIn)
        {
            await toast.Show(message);
        }
    }

    private AdminView CreateAdmin() => new(services, () => RefreshUnread(), _refreshStatus, () => StartSignIn(true));

    private async Task Theme()
    {
        var dialog = new Dialog("Appearance");
        foreach (var (name, theme) in new[]
        {
            ("System", AppTheme.Unspecified),
            ("Light", AppTheme.Light),
            ("Dark", AppTheme.Dark)
        }

        )
        {
            dialog.Body.Add(Ui.Button(name, "theme", async () =>
            {
                Preferences.Set("theme", theme.ToString());
                Application.Current!.UserAppTheme = theme;
                await dialog.Close();
            }));
        }

        await dialog.Show();
    }

    private async Task Settings()
    {
        var current = services.Settings;
        var api = current.Api;
        var authority = current.Authority;
        var hub = current.Hub;
        var dialog = new Dialog("Server settings", () =>
        {
            foreach (var url in new[]
            {
                api,
                authority,
                hub
            }

            )
            {
                if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != "https")
                {
                    throw new InvalidOperationException("Use valid HTTPS server URLs.");
                }
            }

            Preferences.Set("api", api);
            Preferences.Set("authority", authority);
            Preferences.Set("hub", hub);
            services.SessionExpired -= PromptSignIn;
            services.MessageReceived -= ShowToast;
            services = new AppServices();
            services.SessionExpired += PromptSignIn;
            services.MessageReceived += ShowToast;
            return Task.FromResult(true);
        });
        Ui.Field(dialog.Body, "API URL", api, value => api = value);
        Ui.Field(dialog.Body, "Authority", authority, value => authority = value);
        Ui.Field(dialog.Body, "Notification hub", hub, value => hub = value);
        await dialog.Show();
    }
}
