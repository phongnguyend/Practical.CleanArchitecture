using Com.Classifiedads.Calendar;
using Com.Classifiedads.Contacts;

namespace ClassifiedAds.Mobile.Features.Admin;

internal static class DeviceAccess
{
    public static Task<string> Execute(string name, string request)
    {
        var activity = Platform.CurrentActivity ?? throw new InvalidOperationException();
        return Task.Run(() => name == "Calendar"
            ? PhoneCalendar.Execute(activity, request)!
            : PhoneContacts.Execute(activity, request)!);
    }
}
