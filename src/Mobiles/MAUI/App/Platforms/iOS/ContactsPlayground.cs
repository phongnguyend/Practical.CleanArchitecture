using Microsoft.Maui.Handlers;
using ObjCRuntime;
using System.Runtime.InteropServices;
using UIKit;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class ContactsHandler : ViewHandler<ContactsBody, UIControl>
{
    public ContactsHandler() : base(ViewMapper)
    {
    }

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsCreateContacts")]
    private static extern IntPtr CreateContacts();

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsRefreshContacts")]
    private static extern void RefreshContacts(IntPtr handle);

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsAddContact")]
    private static extern void CreateContact(IntPtr handle);

    [DllImport("__Internal", EntryPoint = "ClassifiedAdsCanAddContact")]
    private static extern int CanAddContact(IntPtr handle);

    internal void Reload() => RefreshContacts(PlatformView.Handle);

    internal void AddContact() => CreateContact(PlatformView.Handle);

    protected override UIControl CreatePlatformView() =>
        Runtime.GetNSObject<UIControl>(CreateContacts(), owns: true)!;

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
        VirtualView.AvailabilityChanged?.Invoke(CanAddContact(PlatformView.Handle) != 0);
}
