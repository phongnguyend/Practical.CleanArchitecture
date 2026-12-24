using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Identity.Persistence;

public sealed class PermissionStore : IPermissionStore
{
    private readonly IdentityDbContext _db;

    public PermissionStore(IdentityDbContext db)
    {
        _db = db;
    }

    public Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken) =>
        _db.Set<Role>().Where(role => role.UserRoles.Any(link => link.UserId == userId))
            .SelectMany(role => role.Claims)
            .Where(claim => claim.Type == Permissions.ClaimType)
            .Select(claim => claim.Value).Distinct().ToListAsync(cancellationToken);
}
