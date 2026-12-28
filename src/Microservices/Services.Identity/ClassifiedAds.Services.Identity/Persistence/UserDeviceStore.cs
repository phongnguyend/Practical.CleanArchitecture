using ClassifiedAds.Services.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Identity.Persistence;

public static class UserDeviceStore
{
    public static IQueryable<UserDevice> DevicesFor(this IdentityDbContext db, Guid userId) =>
        db.Set<UserDevice>().Where(device => device.UserId == userId);

    public static async Task<UserDevice> RegisterDeviceAsync(this IdentityDbContext db, UserDevice registration, CancellationToken ct)
    {
        // Lock the unique key range so concurrent first visits cannot create duplicate registrations.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var device = await db.Set<UserDevice>()
            .FromSqlInterpolated($"SELECT * FROM [UserDevices] WITH (UPDLOCK, HOLDLOCK) WHERE [UserId] = {registration.UserId} AND [DeviceIdentifier] = {registration.DeviceIdentifier}")
            .SingleOrDefaultAsync(ct);

        var now = DateTimeOffset.UtcNow;
        if (device == null)
        {
            device = registration;
            device.CreatedDateTime = now;
            db.Add(device);
        }
        else if (device.RevokedAt == null)
        {
            // Preserve the owner's custom name across sign-ins.
            device.ApplicationName = registration.ApplicationName;
            device.OperatingSystem = registration.OperatingSystem;
            device.Browser = registration.Browser;
            device.DeviceType = registration.DeviceType;
            device.LastIpAddress = registration.LastIpAddress;
            device.UpdatedDateTime = now;
        }

        if (device.RevokedAt == null)
        {
            device.LastSeenAt = now;
            await db.SaveChangesAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return device;
    }
}
