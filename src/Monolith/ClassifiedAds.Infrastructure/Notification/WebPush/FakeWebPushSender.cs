using ClassifiedAds.Domain.Entities;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed class FakeWebPushSender : IWebPushSender
{
    public Task SendAsync(WebPushSubscription device, WebPushMessage message, Guid deliveryId, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        return Task.CompletedTask;
    }
}
