using ClassifiedAds.Services.Identity.Entities;
using ClassifiedAds.Services.Identity.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Identity.Endpoints;

public static class UserDevicesEndpoints
{
    public sealed record Registration(Guid DeviceIdentifier, string DeviceName, string DeviceType,
        string ApplicationName, string OperatingSystem = null, string Browser = null);

    public sealed record Rename(string DeviceName);

    public static void Map(IEndpointRouteBuilder builder)
    {
        var group = builder.MapGroup("api/me/devices").WithTags("My devices").RequireAuthorization();
        group.MapGet("", ListDevices);
        group.MapPost("", Register);
        group.MapPut("{id:guid}", RenameDevice);
        group.MapDelete("{id:guid}", Revoke);
    }

    private static Guid Subject(ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : Guid.Empty;

    private static async Task<IResult> ListDevices(ClaimsPrincipal user, IdentityDbContext db, CancellationToken ct)
    {
        var userId = Subject(user);
        if (userId == Guid.Empty)
        {
            return Results.Unauthorized();
        }

        return Results.Ok(await db.DevicesFor(userId).OrderByDescending(x => x.LastSeenAt)
            .Select(x => new
            {
                x.Id, x.DeviceName, x.DeviceType, x.ApplicationName, x.OperatingSystem, x.Browser,
                x.LastIpAddress, x.CreatedDateTime, x.LastSeenAt, x.RevokedAt,
            }).ToListAsync(ct));
    }

    private static async Task<IResult> Register(Registration request, HttpContext context, IdentityDbContext db, CancellationToken ct)
    {
        var userId = Subject(context.User);
        if (userId == Guid.Empty || !await db.Set<User>().AnyAsync(x => x.Id == userId, ct))
        {
            return Results.Unauthorized();
        }

        if (request.DeviceIdentifier == Guid.Empty || !ValidName(request.DeviceName) ||
            !ValidName(request.ApplicationName) || request.DeviceType is not ("Browser" or "Mobile") ||
            request.OperatingSystem?.Length > 100 || request.Browser?.Length > 100)
        {
            return Results.BadRequest("Invalid device registration.");
        }

        var device = await db.RegisterDeviceAsync(new UserDevice
        {
            UserId = userId,
            DeviceIdentifier = request.DeviceIdentifier,
            DeviceName = request.DeviceName.Trim(),
            DeviceType = request.DeviceType,
            ApplicationName = request.ApplicationName.Trim(),
            OperatingSystem = request.OperatingSystem?.Trim(),
            Browser = request.Browser?.Trim(),
            LastIpAddress = context.Connection.RemoteIpAddress?.ToString(),
        }, ct);

        return Results.Ok(new { device.Id, device.RevokedAt });
    }

    private static bool ValidName(string value) => !string.IsNullOrWhiteSpace(value) && value.Length <= 100;

    private static async Task<IResult> RenameDevice(Guid id, Rename request, ClaimsPrincipal user, IdentityDbContext db, CancellationToken ct)
    {
        if (!ValidName(request.DeviceName))
        {
            return Results.BadRequest("Enter a device name of up to 100 characters.");
        }

        var count = await db.DevicesFor(Subject(user)).Where(x => x.Id == id && x.RevokedAt == null)
            .ExecuteUpdateAsync(update => update
                .SetProperty(x => x.DeviceName, request.DeviceName.Trim())
                .SetProperty(x => x.UpdatedDateTime, DateTimeOffset.UtcNow), ct);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }

    private static async Task<IResult> Revoke(Guid id, ClaimsPrincipal user, IdentityDbContext db, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var count = await db.DevicesFor(Subject(user)).Where(x => x.Id == id && x.RevokedAt == null)
            .ExecuteUpdateAsync(update => update
                .SetProperty(x => x.RevokedAt, now)
                .SetProperty(x => x.UpdatedDateTime, now), ct);
        return count == 0 ? Results.NotFound() : Results.NoContent();
    }
}
