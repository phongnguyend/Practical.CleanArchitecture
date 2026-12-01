using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Threading;
using System;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed record WebPushRegistration(string Endpoint, string P256dh, string Auth);

public static class WebPushEndpoints
{
    public static void Map(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/notifications/webpush").RequireAuthorization().RequireRateLimiting("PushNotifications").WithTags("Web Push");
        group.MapGet("/status", (IOptions<WebPushOptions> options) => Results.Ok(new { enabled = options.Value.UsedVapid(), publicKey = options.Value.UsedVapid() ? options.Value.Vapid.PublicKey : "" }));
        group.MapPost("/subscriptions", Register);
        group.MapDelete("/subscriptions/{id:guid}", async (Guid id, ClaimsPrincipal user, WebPushStore db, CancellationToken ct) =>
        {
            var subject = UserId(user);
            if (string.IsNullOrWhiteSpace(subject))
            {
                return Results.Forbid();
            }

            await db.Subscriptions.Where(x => x.Id == id && x.UserId == subject).ExecuteDeleteAsync(ct);
            return Results.NoContent();
        });
    }

    public static string UserId(ClaimsPrincipal user) => user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);

    public static bool ValidEndpoint(string endpoint)
    {
        if (string.IsNullOrWhiteSpace(endpoint) || endpoint.Length > 2048 || !Uri.TryCreate(endpoint, UriKind.Absolute, out var uri)
            || uri.Scheme != "https" || uri.Port != 443 || uri.UserInfo.Length != 0 || uri.Fragment.Length != 0)
        {
            return false;
        }

        // Subscriptions are client input: restrict outbound requests to browser push providers.
        var host = uri.DnsSafeHost.ToLowerInvariant();
        return host == "fcm.googleapis.com" || host == "updates.push.services.mozilla.com"
            || host.EndsWith(".notify.windows.com", StringComparison.Ordinal)
            || host.EndsWith(".push.apple.com", StringComparison.Ordinal);
    }

    public static bool ValidKey(string key, int length)
    {
        try
        {
            var bytes = Convert.FromBase64String((key ?? "").Replace('-', '+').Replace('_', '/').PadRight(((key?.Length ?? 0) + 3) / 4 * 4, '='));
            if (bytes.Length != length)
            {
                return false;
            }

            if (length == 65)
            {
                using var keyPair = ECDiffieHellman.Create(WebPushProtocol.PublicParameters(bytes));
            }

            return true;
        }
        catch (FormatException)
        {
            return false;
        }
        catch (CryptographicException)
        {
            return false;
        }
        catch (ArgumentException)
        {
            return false;
        }
    }

    public static async Task<IResult> Register(WebPushRegistration request, ClaimsPrincipal user, WebPushStore db, IOptions<WebPushOptions> options, CancellationToken ct)
    {
        var subject = UserId(user);
        if (string.IsNullOrWhiteSpace(subject) || subject.Length > 200)
        {
            return Results.Forbid();
        }

        if (!options.Value.UsedVapid())
        {
            return Results.Problem("Browser push delivery is not configured.", statusCode: 503);
        }

        if (!ValidEndpoint(request.Endpoint) || !ValidKey(request.P256dh, 65) || !ValidKey(request.Auth, 16))
        {
            return Results.BadRequest(new { message = "Invalid browser subscription." });
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(request.Endpoint)));
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var subscription = await db.Subscriptions.SingleOrDefaultAsync(x => x.EndpointHash == hash, ct);
        if (subscription != null && subscription.UserId != subject)
        {
            return Results.Conflict(new { message = "This browser subscription belongs to another account." });
        }

        if (subscription == null)
        {
            subscription = new WebPushSubscription { UserId = subject, Endpoint = request.Endpoint, EndpointHash = hash };
            db.Subscriptions.Add(subscription);
        }

        subscription.P256dh = request.P256dh;
        subscription.Auth = request.Auth;
        subscription.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new { id = subscription.Id });
    }
}
