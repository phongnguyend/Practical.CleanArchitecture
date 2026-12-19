using Microsoft.Maui.Handlers;
using ObjCRuntime;
using System.Runtime.InteropServices;
using UIKit;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class CalendarHandler : ViewHandler<CalendarBody, UIControl>
{
    public CalendarHandler() : base(ViewMapper)
    {
    }

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsCreateCalendar")]
    private static extern IntPtr CreateCalendar();

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsRefreshCalendar")]
    private static extern void RefreshCalendar(IntPtr handle);

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsAddEvent")]
    private static extern void CreateEvent(IntPtr handle);

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsCanAddEvent")]
    private static extern int CanAddEvent(IntPtr handle);

    internal void Reload() => RefreshCalendar(PlatformView.Handle);

    internal void AddEvent() => CreateEvent(PlatformView.Handle);

    protected override UIControl CreatePlatformView() =>
        Runtime.GetNSObject<UIControl>(CreateCalendar(), owns: true)!;

    protected override void ConnectHandler(UIControl platformView)
    {
        base.ConnectHandler(platformView);
        platformView.ValueChanged += AvailabilityChanged;
    }

    protected override void DisconnectHandler(UIControl platformView)
    {
        platformView.ValueChanged -= AvailabilityChanged;
        base.DisconnectHandler(platformView);
    }

    private void AvailabilityChanged(object? sender, EventArgs args) =>
        VirtualView.AvailabilityChanged?.Invoke(CanAddEvent(PlatformView.Handle) != 0);
}
