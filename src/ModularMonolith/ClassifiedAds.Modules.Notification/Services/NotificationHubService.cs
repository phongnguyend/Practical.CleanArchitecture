using ClassifiedAds.Modules.Notification.Hubs;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Modules.Notification.Services;

public sealed class NotificationHubService
{
    private readonly IHubContext<NotificationHub> _hub;
    private readonly ILogger<NotificationHubService> _logger;

    public NotificationHubService(IHubContext<NotificationHub> hub, ILogger<NotificationHubService> logger)
    {
        _hub = hub;
        _logger = logger;
    }

    public async Task SendToUserAsync(string userId, string message, CancellationToken cancellationToken)
    {
        try
        {
            await _hub.Clients.User(userId).SendAsync("ReceiveMessage", message, cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception, "Could not deliver the in-app notification over SignalR.");
        }
    }

    public Task BroadcastAsync(string message, CancellationToken cancellationToken)
    {
        return _hub.Clients.All.SendAsync("ReceiveMessage", message, cancellationToken);
    }
}
