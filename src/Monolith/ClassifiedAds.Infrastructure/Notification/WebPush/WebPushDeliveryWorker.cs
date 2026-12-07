using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed class WebPushDeliveryWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<WebPushDeliveryWorker> _logger;

    public WebPushDeliveryWorker(IServiceScopeFactory scopes, ILogger<WebPushDeliveryWorker> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopes.CreateScope();
                await DeliverAsync(scope.ServiceProvider.GetRequiredService<WebPushStore>(), scope.ServiceProvider.GetRequiredService<IWebPushSender>(), stoppingToken);
            }
            catch (Exception error) when (error is not OperationCanceledException)
            {
                // Never log tokens, payloads, credentials, or provider exception messages.
                _logger.LogWarning("Push delivery cycle failed ({ErrorType}).", error.GetType().Name);
            }
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }

    public static async Task DeliverAsync(WebPushStore db, IWebPushSender sender, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var pending = await db.Deliveries.AsNoTracking().Where(x => x.CompletedAt == null && x.NextAttemptAt <= now).OrderBy(x => x.NextAttemptAt).Take(50).ToListAsync(cancellationToken);
        foreach (var item in pending)
        {
            // Atomic lease supports multiple workers. A crash may redeliver after lease expiry;
            // clients deduplicate by notificationId (at-least-once delivery).
            var claimed = await db.Deliveries.Where(x => x.Id == item.Id && x.CompletedAt == null && x.NextAttemptAt <= now)
                .ExecuteUpdateAsync(x => x.SetProperty(d => d.NextAttemptAt, now.AddMinutes(5)).SetProperty(d => d.Attempts, d => d.Attempts + 1), cancellationToken);
            if (claimed == 0)
            {
                continue;
            }
            var device = await db.Subscriptions.AsNoTracking().SingleOrDefaultAsync(x => x.Id == item.SubscriptionId && x.UserId == item.UserId, cancellationToken);
            var message = await db.Messages.AsNoTracking().SingleOrDefaultAsync(x => x.Id == item.MessageId && x.UserId == item.UserId, cancellationToken);
            string errorCode = null;
            var completed = device == null || message == null;
            if (completed)
            {
                errorCode = "SubscriptionRemoved";
            }
            if (!completed)
            {
                try
                {
                    using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                    timeout.CancelAfter(TimeSpan.FromSeconds(30));
                    await sender.SendAsync(device, message, item.Id, timeout.Token);
                    completed = true;
                }
                catch (HttpRequestException error) when (error.StatusCode == HttpStatusCode.NotFound || error.StatusCode == HttpStatusCode.Gone)
                {
                    await db.Subscriptions.Where(x => x.Id == device.Id && x.Endpoint == device.Endpoint && x.UserId == item.UserId).ExecuteDeleteAsync(cancellationToken);
                    completed = true;
                    errorCode = "Unregistered";
                }
                catch (Exception error) when (!cancellationToken.IsCancellationRequested)
                {
                    errorCode = error is HttpRequestException { StatusCode: not null } push ? ((int)push.StatusCode.Value).ToString() : "DeliveryFailed";
                    completed = item.Attempts >= 7;
                }
            }
            await db.Deliveries.Where(x => x.Id == item.Id).ExecuteUpdateAsync(x => x
                .SetProperty(d => d.CompletedAt, completed ? DateTime.UtcNow : (DateTime?)null)
                .SetProperty(d => d.LastError, errorCode)
                .SetProperty(d => d.NextAttemptAt, DateTime.UtcNow.AddSeconds(Math.Min(3600, 30 * Math.Pow(2, item.Attempts)))), cancellationToken);
        }
    }
}
