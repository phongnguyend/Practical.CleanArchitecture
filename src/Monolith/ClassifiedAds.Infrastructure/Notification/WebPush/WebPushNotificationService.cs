using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public interface IWebPushNotificationService
{
    Task<Guid?> EnqueueAsync(string userId, string title, string body, CancellationToken cancellationToken = default);
}

public sealed class WebPushNotificationService : IWebPushNotificationService
{
    private readonly WebPushStore _db;
    private readonly WebPushOptions _options;

    public WebPushNotificationService(WebPushStore db, IOptions<WebPushOptions> options)
    {
        _db = db;
        _options = options.Value;
    }

    public async Task<Guid?> EnqueueAsync(string userId, string title, string body, CancellationToken cancellationToken = default)
    {
        if (!_options.UsedVapid() && !_options.UsedFake())
        {
            throw new InvalidOperationException("Unsupported Web Push provider.");
        }
        if (string.IsNullOrWhiteSpace(userId) || userId.Length > 200 || string.IsNullOrWhiteSpace(title) || title.Length > 100 || string.IsNullOrWhiteSpace(body) || body.Length > 500)
        {
            throw new ArgumentException("Invalid push notification.");
        }
        var message = new WebPushMessage { UserId = userId, Title = title, Body = body, CreatedAt = DateTime.UtcNow };
        var devices = await _db.Subscriptions.Where(x => x.UserId == userId).Select(x => x.Id).ToListAsync(cancellationToken);
        _db.Messages.Add(message);
        foreach (var device in devices)
        {
            _db.Deliveries.Add(new WebPushDelivery { Message = message, SubscriptionId = device, UserId = userId, NextAttemptAt = message.CreatedAt });
        }
        // Push message and delivery queue commit together.
        await _db.SaveChangesAsync(cancellationToken);
        return message.Id;
    }
}
