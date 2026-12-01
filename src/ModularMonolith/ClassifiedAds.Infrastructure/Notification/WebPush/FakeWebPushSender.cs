using ClassifiedAds.Domain.Entities;
using System.Threading.Tasks;
using System.Threading;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed class FakeWebPushSender : IWebPushSender
{
    public Task SendAsync(WebPushSubscription device, WebPushMessage message, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        return Task.CompletedTask;
    }
}
