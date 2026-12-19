using Android.Widget;
using Com.Classifiedads.Contacts;
using Microsoft.Maui.Handlers;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class ContactsHandler : ViewHandler<ContactsBody, FrameLayout>
{
    private ContactsPanel? _panel;

    internal void Reload() => _panel?.Reload();

    internal void AddContact() => _panel?.AddContact();

    public ContactsHandler() : base(ViewMapper)
    {
    }

    protected override FrameLayout CreatePlatformView() => new(Context);

    protected override void ConnectHandler(FrameLayout platformView)
    {
        base.ConnectHandler(platformView);
        Application.Current!.RequestedThemeChanged += ThemeChanged;
        Render();
    }

    protected override void DisconnectHandler(FrameLayout platformView)
    {
        Application.Current!.RequestedThemeChanged -= ThemeChanged;
        platformView.RemoveAllViews();
        _panel = null;
        base.DisconnectHandler(platformView);
    }

    private void ThemeChanged(object? sender, AppThemeChangedEventArgs args) => Render();

    private void Render()
    {
        var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("No active window.");
        var dark = Application.Current!.RequestedTheme == AppTheme.Dark;
        var changed = new Java.Lang.Runnable(() => VirtualView.AvailabilityChanged?.Invoke(_panel?.CanAdd() == true));
        _panel = new ContactsPanel(activity, dark, changed);
        PlatformView.RemoveAllViews();
        PlatformView.AddView(_panel.PanelView, -1, -1);
    }
}
