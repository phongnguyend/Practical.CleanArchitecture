using ClassifiedAds.Infrastructure.Notification.MobilePush;
using ClassifiedAds.Infrastructure.Notification.WebPush;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification;

public static class NotificationEndpoints
{
    public static void Map(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/notifications").RequireAuthorization().WithTags("Notifications");
        group.MapGet("/inbox", GetInbox);
        group.MapGet("/unread-count", async (ClaimsPrincipal user, NotificationStore db, CancellationToken ct) =>
        {
            var subject = UserId(user);
            if (string.IsNullOrWhiteSpace(subject))
            {
                return Results.Forbid();
            }

            var unreadCount = await db.Messages.CountAsync(x => x.UserId == subject && x.ReadAt == null, ct);
            return Results.Ok(new { unreadCount });
        });
        group.MapPut("/inbox/{id:guid}/read", MarkRead);
        group.MapPut("/mobilepush/deliveries/{id:guid}/opened", MarkMobilePushOpened);
        group.MapPut("/webpush/deliveries/{id:guid}/opened", MarkWebPushOpened);
    }

    public static async Task<IResult> GetInbox(ClaimsPrincipal user, NotificationStore db, int? page, CancellationToken ct)
    {
        var subject = UserId(user);
        if (string.IsNullOrWhiteSpace(subject))
        {
            return Results.Forbid();
        }

        var query = db.Messages.AsNoTracking().Where(x => x.UserId == subject);
        var total = await query.CountAsync(ct);
        var unreadCount = await query.CountAsync(x => x.ReadAt == null, ct);
        var items = await query.OrderByDescending(x => x.CreatedAt).ThenBy(x => x.Id)
            .Skip((Math.Clamp(page ?? 1, 1, 10000) - 1) * 20).Take(20)
            .Select(x => new { x.Id, x.Title, x.Body, x.MessageType, x.JsonPayload, x.CreatedAt, x.ReadAt }).ToListAsync(ct);
        return Results.Ok(new { items, total, unreadCount });
    }

    public static async Task<IResult> MarkRead(Guid id, ClaimsPrincipal user, NotificationStore db, CancellationToken ct)
    {
        var subject = UserId(user);
        if (string.IsNullOrWhiteSpace(subject))
        {
            return Results.Forbid();
        }

        var count = await db.Messages.Where(x => x.Id == id && x.UserId == subject)
            .ExecuteUpdateAsync(x => x.SetProperty(m => m.ReadAt, m => m.ReadAt ?? DateTime.UtcNow), ct);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }

    public static async Task<IResult> MarkMobilePushOpened(Guid id, ClaimsPrincipal user, MobilePushStore db, CancellationToken ct)
    {
        var subject = UserId(user);
        if (string.IsNullOrWhiteSpace(subject))
        {
            return Results.Forbid();
        }

        var count = await db.Deliveries.Where(x => x.Id == id && x.UserId == subject)
            .ExecuteUpdateAsync(x => x.SetProperty(d => d.OpenedAt, d => d.OpenedAt ?? DateTime.UtcNow), ct);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }

    public static async Task<IResult> MarkWebPushOpened(Guid id, ClaimsPrincipal user, WebPushStore db, CancellationToken ct)
    {
        var subject = UserId(user);
        if (string.IsNullOrWhiteSpace(subject))
        {
            return Results.Forbid();
        }

        var count = await db.Deliveries.Where(x => x.Id == id && x.UserId == subject)
            .ExecuteUpdateAsync(x => x.SetProperty(d => d.OpenedAt, d => d.OpenedAt ?? DateTime.UtcNow), ct);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }

    private static string UserId(ClaimsPrincipal user) => user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);
}
