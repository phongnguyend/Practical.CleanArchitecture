using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace ClassifiedAds.Services.Notification.Hubs;

public sealed class NotificationUserIdProvider : IUserIdProvider
{
    public string GetUserId(HubConnectionContext connection) => GetSubject(connection.User);

    public static string GetSubject(ClaimsPrincipal user) =>
        user?.FindFirst("sub")?.Value ?? user?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
}
