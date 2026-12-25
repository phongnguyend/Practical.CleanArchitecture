using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Caching.Hybrid;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Web.ClaimsTransformations;

public class CustomClaimsTransformation : IClaimsTransformation
{
    private readonly HybridCache _cache;
    private readonly IPermissionStore _permissionStore;

    public CustomClaimsTransformation(HybridCache cache, IPermissionStore permissionStore)
    {
        _cache = cache;
        _permissionStore = permissionStore;
    }

    public async Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        var identity = principal.Identities.FirstOrDefault(x => x.IsAuthenticated);
        if (identity == null)
        {
            return principal;
        }

        var userClaim = identity.FindFirst("sub") ?? identity.FindFirst(ClaimTypes.NameIdentifier);
        // Discard grants from earlier sign-ins, even when the subject is missing.
        var claims = principal.Claims.Where(claim => !claim.Type.Equals(Permissions.ClaimType, StringComparison.OrdinalIgnoreCase)).ToList();

        if (Guid.TryParse(userClaim?.Value, out var userId) && userId != Guid.Empty)
        {
            var issuedAt = identity.FindFirst("iat")?.Value;

            var cacheKey = $"permissions/{userId}/{issuedAt}";

            var permissions = await _cache.GetOrCreateAsync(cacheKey,
                async (cancellationToken) => await GetPermissionsAsync(userId, cancellationToken),
                tags: ["permissions", $"permissions/{userId}"]);

            claims.AddRange(permissions.Select(p => new Claim(Permissions.ClaimType, p)));
        }

        var newIdentity = new ClaimsIdentity(claims, identity.AuthenticationType, identity.NameClaimType, identity.RoleClaimType);
        return new ClaimsPrincipal(newIdentity);
    }

    private async Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken)
    {
        var permissions = await _permissionStore.GetPermissionsAsync(userId, cancellationToken);
        return permissions.Where(Permissions.Keys.Contains).Distinct().ToList();
    }
}
