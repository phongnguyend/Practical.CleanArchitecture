using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Domain.Identity;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Persistence;

public sealed class PermissionStore : IPermissionStore
{
    private readonly AdsDbContext _db;

    public PermissionStore(AdsDbContext db)
    {
        _db = db;
    }

    public Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken) =>
        _db.Set<Role>().Where(role => role.UserRoles.Any(link => link.UserId == userId))
            .SelectMany(role => role.Claims)
            .Where(claim => claim.Type == Permissions.ClaimType)
            .Select(claim => claim.Value).Distinct().ToListAsync(cancellationToken);
}
