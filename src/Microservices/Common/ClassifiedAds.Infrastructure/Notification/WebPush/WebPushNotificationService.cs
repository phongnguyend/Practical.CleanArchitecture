using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Linq;
using System.Threading.Tasks;
using System.Threading;
using System;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public interface IWebPushNotificationService
{
    Task<Guid?> EnqueueAsync(string userId, string title, string body, string section = "notifications", CancellationToken cancellationToken = default);
}

public sealed class WebPushNotificationService : IWebPushNotificationService
{
    public static readonly string[] Sections = { "home", "products", "files", "users", "roles", "configurationgroups", "auditlogs", "notifications" };
    private readonly WebPushStore _db;
    private readonly WebPushOptions _options;

    public WebPushNotificationService(WebPushStore db, IOptions<WebPushOptions> options)
    {
        _db = db;
        _options = options.Value;
    }

    public async Task<Guid?> EnqueueAsync(string userId, string title, string body, string section = "notifications", CancellationToken cancellationToken = default)
    {
        if (!_options.UsedVapid() && !_options.UsedFake())
        {
            throw new InvalidOperationException("Unsupported Web Push provider.");
        }
        if (string.IsNullOrWhiteSpace(userId) || userId.Length > 200 || string.IsNullOrWhiteSpace(title) || title.Length > 100 || string.IsNullOrWhiteSpace(body) || body.Length > 500 || !Sections.Contains(section, StringComparer.Ordinal))
        {
            throw new ArgumentException("Invalid push notification.");
        }
        var message = new WebPushMessage { UserId = userId, Title = title, Body = body, Section = section, CreatedAt = DateTime.UtcNow };
        var devices = await _db.Subscriptions.Where(x => x.UserId == userId).Select(x => x.Id).ToListAsync(cancellationToken);
        _db.Messages.Add(message);
        foreach (var device in devices)
        {
            _db.Deliveries.Add(new WebPushDelivery { Message = message, SubscriptionId = device, UserId = userId, NextAttemptAt = message.CreatedAt });
        }
        // Inbox and delivery queue commit together.
        await _db.SaveChangesAsync(cancellationToken);
        return message.Id;
    }
}
