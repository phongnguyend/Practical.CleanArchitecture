namespace ClassifiedAds.Mobile.Core.Notifications;

public sealed record NotificationTarget(Guid Id, string Section)
{
    public static NotificationTarget? Parse(string? id, string? section)
    {
        if (!Guid.TryParseExact(id, "D", out var notificationId))
        {
            return null;
        }

        return new NotificationTarget(notificationId, "notifications");
    }
}
