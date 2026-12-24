using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Identity.Entities;
using ClassifiedAds.Services.Identity.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;
using System;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Identity.Endpoints;

public static class PermissionEndpoints
{
    public sealed record Assignment(string[] Permissions, string[] ExpectedPermissions = null);

    public static void Map(IEndpointRouteBuilder builder)
    {
        var api = builder.MapGroup("api").WithTags("Permissions").RequireAuthorization();
        api.MapGet("permissions", () => Permissions.Groups).WithName("Permissions_Get");
        api.MapGet("roles/{id:guid}/permissions", GetRolePermissions)
            .WithName("Permissions_GetRole")
            .RequirePermission(Permissions.GetRolePermissions);
        api.MapPut("roles/{id:guid}/permissions", Save)
            .WithName("Permissions_UpdateRole")
            .RequirePermission(Permissions.UpdateRolePermissions);
        api.MapGet("users/{id:guid}/permissions", Effective)
            .WithName("Permissions_GetUser")
            .RequirePermission(Permissions.GetUserPermissions);
        api.MapGet("me/permissions", GetMine).WithName("Permissions_GetMine");
    }

    private static Guid Subject(ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : Guid.Empty;

    private static string[] Grants(Role role) => role.Claims
        .Where(claim => claim.Type == Permissions.ClaimType && Permissions.Keys.Contains(claim.Value))
        .Select(claim => claim.Value).Distinct().Order().ToArray();

    private static async Task<IResult> GetRolePermissions(Guid id,
        [FromServices] IdentityDbContext db, CancellationToken ct)
    {
        var role = await db.Set<Role>().AsNoTracking().Include(r => r.Claims).SingleOrDefaultAsync(r => r.Id == id, ct);
        return role == null ? Results.NotFound() : Results.Ok(new { Permissions.Groups, Permissions = Grants(role) });
    }

    private static async Task<IResult> Save(Guid id, Assignment request, ClaimsPrincipal user,
        [FromServices] HybridCache cache,
        [FromServices] IdentityDbContext db, CancellationToken ct)
    {
        if (request.Permissions == null || request.Permissions.Any(key => !Permissions.Keys.Contains(key)))
        {
            return Results.BadRequest("Provide an array of known permission keys.");
        }

        var desired = request.Permissions.ToHashSet();
        if (id == Role.GlobalAdministratorId && !desired.SetEquals(Permissions.Keys))
        {
            return Results.Conflict("Global Administrator must retain all permissions.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var role = await db.Set<Role>().Include(r => r.Claims).SingleOrDefaultAsync(r => r.Id == id, ct);
        if (role == null)
        {
            return Results.NotFound();
        }

        var current = Grants(role).ToHashSet();
        var caller = user.FindAll(Permissions.ClaimType).Select(claim => claim.Value);
        if (desired.Except(current).Except(caller).Any())
        {
            return Results.Forbid();
        }

        if (request.ExpectedPermissions != null && !current.SetEquals(request.ExpectedPermissions) && !current.SetEquals(desired))
        {
            return Results.Conflict("Permissions changed. Reload the role before saving.");
        }

        foreach (var claim in role.Claims.Where(c => c.Type == Permissions.ClaimType && Permissions.Keys.Contains(c.Value)).ToList())
        {
            if (!desired.Remove(claim.Value))
            {
                db.Remove(claim);
            }
        }

        foreach (var key in desired)
        {
            role.Claims.Add(new RoleClaim { Type = Permissions.ClaimType, Value = key });
        }

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        await cache.RemoveByTagAsync("permissions");
        return Results.NoContent();
    }

    // Call inside the transaction that removes membership, deletes or locks the account.
    internal static async Task<bool> IsLastAdministrator(Guid userId, IdentityDbContext db, CancellationToken ct)
    {
        var members = db.Set<UserRole>().Where(link => link.RoleId == Role.GlobalAdministratorId);
        return await members.AnyAsync(link => link.UserId == userId, ct)
            && !await members.AnyAsync(link => link.UserId != userId &&
                (!link.User.LockoutEnabled || link.User.LockoutEnd == null || link.User.LockoutEnd <= DateTimeOffset.UtcNow), ct);
    }

    internal static async Task<bool> CanAssignRole(Guid roleId, ClaimsPrincipal user, IdentityDbContext db, CancellationToken ct)
    {
        // A membership change must not grant privileges the caller does not have.
        var caller = user.FindAll(Permissions.ClaimType).Select(claim => claim.Value);
        var role = await db.Set<Role>().AsNoTracking().Include(r => r.Claims).SingleOrDefaultAsync(r => r.Id == roleId, ct);
        return role == null || !Grants(role).Except(caller).Any();
    }

    private static Task<IResult> GetMine(ClaimsPrincipal user, [FromServices] IdentityDbContext db, CancellationToken ct) =>
        Effective(Subject(user), db, ct);

    private static async Task<IResult> Effective(Guid id, [FromServices] IdentityDbContext db, CancellationToken ct)
    {
        if (!await db.Set<User>().AnyAsync(u => u.Id == id, ct))
        {
            return Results.NotFound();
        }

        var roles = await db.Set<Role>().AsNoTracking().Where(r => r.UserRoles.Any(link => link.UserId == id))
            .Include(r => r.Claims).ToListAsync(ct);
        return Results.Ok(roles.SelectMany(role => Grants(role).Select(key => new { Key = key, Role = role.Name }))
            .GroupBy(grant => grant.Key).OrderBy(group => group.Key)
            .Select(group => new { Key = group.Key, Roles = group.Select(grant => grant.Role).Order() }));
    }
}
