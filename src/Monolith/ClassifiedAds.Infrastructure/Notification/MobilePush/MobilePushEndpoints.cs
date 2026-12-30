using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.MobilePush;

public sealed record MobilePushDeviceRegistration(string App, string Platform, string Token, Guid? Id = null);

public static class MobilePushEndpoints
{
    private static string UserId(ClaimsPrincipal user) => user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);

    public static void Map(IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/notifications").RequireAuthorization().RequireRateLimiting("PushNotifications").WithTags("Notifications");
        group.MapGet("/status", (IOptions<MobilePushOptions> options) => Results.Ok(new { enabled = options.Value.UsedFirebase(), allowTestMessages = options.Value.UsedFirebase() && options.Value.AllowTestMessages }));
        group.MapPost("/devices", Register);
        group.MapDelete("/devices/{id:guid}", async (Guid id, ClaimsPrincipal user, MobilePushStore db, IOptions<MobilePushOptions> options, CancellationToken ct) =>
        {
            if (!options.Value.UsedFirebase())
            {
                return Results.NoContent();
            }
            var subject = UserId(user);
            if (string.IsNullOrEmpty(subject))
            {
                return Results.Forbid();
            }
            await db.Devices.Where(x => x.Id == id && x.UserId == subject).ExecuteDeleteAsync(ct);
            return Results.NoContent();
        });
        group.MapPost("/test", async (ClaimsPrincipal user, IOptions<MobilePushOptions> options, IMobilePushNotificationService notifications, NotificationStore inbox, CancellationToken ct) =>
        {
            if (!options.Value.UsedFirebase() || !options.Value.AllowTestMessages)
            {
                return Results.NotFound();
            }
            var subject = UserId(user);
            if (string.IsNullOrEmpty(subject))
            {
                return Results.Forbid();
            }
            await using var transaction = await inbox.Database.BeginTransactionAsync(ct);
            var id = await notifications.EnqueueAsync(subject, "Push notifications are working", "This notification was requested from your mobile app.", cancellationToken: ct);
            await inbox.CreateAsync(subject, "Push notifications are working", "This notification was requested from your mobile app.", ct: ct);
            await transaction.CommitAsync(ct);
            return Results.Accepted(value: new { id });
        });
    }

    public static async Task<IResult> Register(MobilePushDeviceRegistration request, ClaimsPrincipal user, MobilePushStore db, IOptions<MobilePushOptions> options, CancellationToken ct)
    {
        if (!options.Value.UsedFirebase())
        {
            return Results.Problem("Push notifications are not configured.", statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        var subject = UserId(user);
        if (string.IsNullOrEmpty(subject) || subject.Length > 200)
        {
            return Results.Forbid();
        }
        var apps = new[] { "Kotlin", "Flutter", "ReactNative", "MAUI", "Capacitor", "Swift" };
        if (!apps.Contains(request.App, StringComparer.Ordinal) || (request.Platform != "android" && request.Platform != "ios")
            || string.IsNullOrWhiteSpace(request.Token) || request.Token.Length > 2048 || request.Token.Any(char.IsWhiteSpace))
        {
            return Results.BadRequest(new { message = "Invalid device registration." });
        }
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(request.Token)));
        var existing = await db.Devices.SingleOrDefaultAsync(x => x.TokenHash == hash, ct);
        var previous = request.Id.HasValue ? await db.Devices.SingleOrDefaultAsync(x => x.Id == request.Id.Value, ct) : null;
        if ((existing != null && existing.UserId != subject) || (previous != null && previous.UserId != subject))
        {
            return Results.Conflict(new { message = "This device registration belongs to another account." });
        }

        var device = existing ?? previous;
        if (device == null && await db.Devices.CountAsync(x => x.UserId == subject, ct) >= 20)
        {
            return Results.Problem("Device limit reached.", statusCode: StatusCodes.Status409Conflict);
        }

        if (existing != null && previous != null && existing.Id != previous.Id)
        {
            await db.Devices.Where(x => x.Id == previous.Id && x.UserId == subject).ExecuteDeleteAsync(ct);
        }

        if (device == null)
        {
            device = new MobilePushDevice { UserId = subject };
            db.Devices.Add(device);
        }
        device.App = request.App;
        device.Platform = request.Platform;
        device.Token = request.Token;
        device.TokenHash = hash;
        device.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new { id = device.Id });
    }
}
