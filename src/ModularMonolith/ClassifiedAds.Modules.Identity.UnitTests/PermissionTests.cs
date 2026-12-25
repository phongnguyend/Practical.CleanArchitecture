using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization.Requirements;
using ClassifiedAds.Infrastructure.Web.ClaimsTransformations;
using ClassifiedAds.Modules.Identity.Endpoints;
using ClassifiedAds.Modules.Identity.Entities;
using ClassifiedAds.Modules.Identity.Persistence;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.Modules.Identity.UnitTests;

public class PermissionTests
{
    [Fact]
    public void EveryPermissionKeyIsListedOnce()
    {
        var keys = typeof(Permissions).GetFields()
            .Where(field => field.IsLiteral && field.FieldType == typeof(string))
            .Select(field => (string)field.GetRawConstantValue()).Order();
        var entries = Permissions.Groups.SelectMany(group => group.Permissions).ToArray();
        Assert.Equal(keys, entries.Select(item => item.Key).Order());
        Assert.Equal(entries.Length, Permissions.Keys.Count);
        Assert.All(entries, item => Assert.DoesNotContain(":", item.Key));
        Assert.All(entries, item => Assert.False(string.IsNullOrWhiteSpace(item.Label)));
    }

    [Fact]
    public async Task PermissionAndNamedPolicyCanShareTheSameName()
    {
        var services = new ServiceCollection();
        services.AddAuthorization(options => options.AddPolicy("GetProducts", policy => policy.RequireRole("Staff")));
        services.AddAuthorizationPolicies(typeof(PermissionTests).Assembly);
        await using var provider = services.BuildServiceProvider();
        var policies = provider.GetRequiredService<IAuthorizationPolicyProvider>();

        var named = await policies.GetPolicyAsync("GetProducts");
        var permission = await policies.GetPolicyAsync("Permission:GetProducts");

        Assert.NotNull(named);
        Assert.Empty(named.Requirements.OfType<PermissionRequirement>());
        Assert.Equal("GetProducts", Assert.Single(permission.Requirements.OfType<PermissionRequirement>()).PermissionName);
    }

    [Fact]
    public void SeededUserIsGlobalAdministratorWithEveryPermission()
    {
        var options = new DbContextOptionsBuilder<IdentityDbContext>()
            .UseSqlServer("Server=localhost;Database=ModelOnly;Integrated Security=True")
            .Options;
        using var db = new IdentityDbContext(options);
        var model = db.GetService<IDesignTimeModel>().Model;
        var user = Assert.Single(model.FindEntityType(typeof(User)).GetSeedData(),
            row => Equals(row[nameof(User.Email)], "phong@gmail.com"));
        var role = Assert.Single(model.FindEntityType(typeof(Role)).GetSeedData(),
            row => Equals(row[nameof(Role.Name)], "Global Administrator"));
        Assert.Equal("GLOBAL ADMINISTRATOR", role[nameof(Role.NormalizedName)]);

        Assert.Single(model.FindEntityType(typeof(UserRole)).GetSeedData(),
            row => Equals(row[nameof(UserRole.UserId)], user[nameof(User.Id)])
                && Equals(row[nameof(UserRole.RoleId)], role[nameof(Role.Id)]));

        var claims = model.FindEntityType(typeof(RoleClaim)).GetSeedData()
            .Where(row => Equals(row["RoleId"], role[nameof(Role.Id)]) && Equals(row[nameof(RoleClaim.Type)], "permission"))
            .ToList();
        Assert.Equal(Permissions.Keys.Order(), claims.Select(row => (string)row[nameof(RoleClaim.Value)]).Order());
        Assert.Equal(claims.Count, claims.Select(row => row[nameof(RoleClaim.Id)]).Distinct().Count());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("not-a-user-id")]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    public async Task MissingOrInvalidSubjectNeverLoadsGrants(string subject)
    {
        var identity = new ClaimsIdentity("Test");
        identity.AddClaim(new Claim(Permissions.ClaimType, Permissions.GetProducts));
        if (subject != null)
        {
            identity.AddClaim(new Claim("sub", subject));
        }

        var requirement = new PermissionRequirement { PermissionName = Permissions.GetProducts };
        var http = new DefaultHttpContext();
        var services = new ServiceCollection();
        services.AddHybridCache();
        await using var provider = services.BuildServiceProvider();
        var store = new TestPermissionStore();
        var transformer = new CustomClaimsTransformation(provider.GetRequiredService<HybridCache>(), store);
        var principal = await transformer.TransformAsync(new ClaimsPrincipal(identity));
        var context = new AuthorizationHandlerContext([requirement], principal, http);
        await new PermissionRequirementHandler().HandleAsync(context);
        Assert.False(context.HasSucceeded);
        Assert.Equal(0, store.Reads);
    }

    [Fact]
    public async Task EndpointReusesGrantsUntilMembershipOrRoleChanges()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddAuthentication("Test").AddCookie("Test", options =>
        {
            options.Events.OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            };
        });
        builder.Services.AddAuthorization();
        builder.Services.AddHybridCache();
        builder.Services.AddAuthorizationPolicies(typeof(PermissionTests).Assembly);
        var subject = Guid.NewGuid();
        var store = new TestPermissionStore
        {
            Grants = [Permissions.UpdateUser, Permissions.UpdateRole],
        };
        builder.Services.AddSingleton<IPermissionStore>(store);
        await using var app = builder.Build();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapPost("/sign-in", async (HttpContext http) =>
        {
            var identity = new ClaimsIdentity([
                new Claim("sub", subject.ToString()),
                new Claim(Permissions.ClaimType, Permissions.UpdateRole),
            ], "Test");
            await http.SignInAsync("Test", new ClaimsPrincipal(identity));
        });
        app.MapGet("/membership", () => Results.Ok())
            .RequirePermission(Permissions.UpdateUser)
            .RequirePermission(Permissions.UpdateRole);
        await app.StartAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        using var login = await client.PostAsync("sign-in", null);
        login.EnsureSuccessStatusCode();
        using var allowed = await client.GetAsync("membership");
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.Equal(subject, store.LastUserId);
        Assert.Equal(1, store.Reads);

        store.Grants = [Permissions.UpdateUser];
        using var cached = await client.GetAsync("membership");
        Assert.Equal(HttpStatusCode.OK, cached.StatusCode);
        Assert.Equal(1, store.Reads);

        var cache = app.Services.GetRequiredService<HybridCache>();
        await cache.RemoveByTagAsync($"permissions/{subject}");
        using var denied = await client.GetAsync("membership");
        Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);
        Assert.Equal(2, store.Reads);

        store.Grants = [Permissions.UpdateUser, Permissions.UpdateRole];
        await cache.RemoveByTagAsync("permissions");
        using var restored = await client.GetAsync("membership");
        Assert.Equal(HttpStatusCode.OK, restored.StatusCode);
        Assert.Equal(3, store.Reads);
    }

    [Theory]
    [InlineData("Permissions_GetRole", Permissions.GetRolePermissions)]
    [InlineData("Permissions_UpdateRole", Permissions.UpdateRolePermissions)]
    [InlineData("Permissions_GetUser", Permissions.GetUserPermissions)]
    [InlineData("Permissions_GetMine", null)]
    public async Task PermissionRoutesRequireTheirOwnPolicy(string name, string permission)
    {
        var builder = WebApplication.CreateBuilder();
        await using var app = builder.Build();
        PermissionEndpoints.Map(app);
        var endpoint = ((IEndpointRouteBuilder)app).DataSources.SelectMany(source => source.Endpoints)
            .Single(route => route.Metadata.GetMetadata<IEndpointNameMetadata>().EndpointName == name);
        var policies = endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>();
        Assert.Contains(policies, policy => policy.Policy == null);
        var expectedPolicy = permission == null ? null : $"Permission:{permission}";
        Assert.Equal(expectedPolicy, policies.SingleOrDefault(policy => policy.Policy != null)?.Policy);
    }

    [Theory]
    [InlineData(Permissions.UpdateRole, HttpStatusCode.Forbidden)]
    [InlineData(Permissions.UpdateRolePermissions, HttpStatusCode.Conflict)]
    public async Task PermissionAdministrationRequiresExplicitGrantsAndProtectsGlobalAdministrator(
        string grant, HttpStatusCode expectedStatus)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Services.AddAuthentication("Test").AddCookie("Test", options =>
        {
            options.Events.OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = (int)HttpStatusCode.Forbidden;
                return Task.CompletedTask;
            };
        });
        builder.Services.AddAuthorization();
        builder.Services.AddHybridCache();
        builder.Services.AddAuthorizationPolicies(typeof(PermissionTests).Assembly);
        builder.Services.AddSingleton<IPermissionStore>(new TestPermissionStore { Grants = [grant] });
        builder.Services.AddDbContext<IdentityDbContext>();
        await using var app = builder.Build();
        app.UseAuthentication();
        app.Use(async (context, next) =>
        {
            context.User = new ClaimsPrincipal(new ClaimsIdentity([
                new Claim("sub", Guid.NewGuid().ToString()),
                new Claim(Permissions.ClaimType, grant),
            ], "Test"));
            await next(context);
        });
        app.UseAuthorization();
        PermissionEndpoints.Map(app);
        await app.StartAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        var path = $"api/roles/{Role.GlobalAdministratorId}/permissions";
        using var catalog = await client.GetAsync("api/permissions");
        Assert.Equal(HttpStatusCode.OK, catalog.StatusCode);
        using var read = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.Forbidden, read.StatusCode);
        using var write = await client.PutAsJsonAsync(path, new { permissions = new[] { Permissions.UpdateRole } });
        Assert.Equal(expectedStatus, write.StatusCode);
        using var other = await client.GetAsync($"api/users/{Guid.NewGuid()}/permissions");
        Assert.Equal(HttpStatusCode.Forbidden, other.StatusCode);
    }

    private sealed class TestPermissionStore : IPermissionStore
    {
        public List<string> Grants { get; set; } = [];

        public int Reads { get; private set; }

        public Guid LastUserId { get; private set; }

        public Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken)
        {
            Reads++;
            LastUserId = userId;
            return Task.FromResult(Grants);
        }
    }
}
