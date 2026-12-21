using System;
using System.Globalization;

namespace ClassifiedAds.Mobile.Features.Notifications;

public sealed class NotificationRefreshStatus
{
    public event Action? Changed;

    public string Status { get; private set; } = "Waiting";

    public DateTime? StartedAt { get; private set; }

    public DateTime? FinishedAt { get; private set; }

    public static string Timestamp(DateTime? at) =>
        at?.ToString("yyyy-MM-dd HH:mm:ss.fff 'UTC'", CultureInfo.InvariantCulture) ?? string.Empty;

    public static string TimeAgo(DateTime? at, string fallback = "Not yet")
    {
        if (!at.HasValue)
        {
            return fallback;
        }

        var delta = DateTime.UtcNow - at.Value;
        var elapsed = delta.Duration();
        var (value, unit) = elapsed.TotalSeconds switch
        {
            < 60 => (Math.Max(0, elapsed.Seconds), "second"),
            < 3600 => (elapsed.Minutes, "minute"),
            < 86400 => (elapsed.Hours, "hour"),
            _ => (elapsed.Days, "day"),
        };
        var duration = $"{value} {unit}{(value == 1 ? "" : "s")}";
        return delta < TimeSpan.Zero ? $"in {duration}" : $"{duration} ago";
    }

    public void Start()
    {
        Status = "Refreshing";
        StartedAt = DateTime.UtcNow;
        FinishedAt = null;
        Changed?.Invoke();
    }

    public void Finish(bool success)
    {
        Status = success ? "Refreshed" : "Failed";
        FinishedAt = DateTime.UtcNow;
        Changed?.Invoke();
    }

    public void Reset()
    {
        Status = "Waiting";
        StartedAt = null;
        FinishedAt = null;
        Changed?.Invoke();
    }
}
