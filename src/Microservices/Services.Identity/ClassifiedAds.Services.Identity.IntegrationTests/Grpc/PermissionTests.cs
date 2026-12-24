using ClassifiedAds.Application;
using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Infrastructure.Web.ClaimsTransformations;
using ClassifiedAds.Services.Identity.Grpc.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.Services.Identity.IntegrationTests.Grpc;

public class PermissionTests
{
    private static readonly Guid Subject = Guid.NewGuid();

    [Fact]
    public async Task OnlyTheAuthenticatedSubjectCanReadCurrentGrantsOverGrpc()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.ConfigureKestrel(options =>
            options.Listen(IPAddress.Loopback, 0, endpoint => endpoint.Protocols = HttpProtocols.Http2));
        builder.Services.AddGrpc();
        builder.Services.AddHybridCache();
        builder.Services.AddScoped<Dispatcher>();
        builder.Services.AddAuthentication("Test").AddScheme<AuthenticationSchemeOptions, TestHandler>("Test", null);
        builder.Services.AddAuthorization();
        var store = new TestPermissionStore();
        builder.Services.AddSingleton<IPermissionStore>(store);
        builder.Services.AddAuthorizationPolicies(typeof(PermissionTests).Assembly);
        await using var app = builder.Build();
        var requests = 0;
        app.Use(async (context, next) =>
        {
            Interlocked.Increment(ref requests);
            await next(context);
        });
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapGrpcService<UserService>();
        await app.StartAsync();

        var services = new ServiceCollection();
        builder.Configuration["Services:Identity:Grpc"] = app.Urls.Single();
        services.AddHybridCache();
        services.AddSingleton<IConfiguration>(builder.Configuration);
        services.AddAuthorizationPolicies(typeof(PermissionTests).Assembly);
        await using var provider = services.BuildServiceProvider();
        await using var scope = provider.CreateAsyncScope();
        var client = scope.ServiceProvider.GetRequiredService<IPermissionStore>();
        var http = new DefaultHttpContext();
        provider.GetRequiredService<IHttpContextAccessor>().HttpContext = http;
        Assert.Empty(await client.GetPermissionsAsync(Subject, default));
        http.Request.Headers.Authorization = "Bearer test";
        Assert.Empty(await client.GetPermissionsAsync(Guid.NewGuid(), default));
        Assert.Equal(store.Grants, await client.GetPermissionsAsync(Subject, default));
        var cache = provider.GetRequiredService<HybridCache>();
        var initialRequests = requests;
        async Task<string[]> TransformAsync(string issuedAt)
        {
            var transformer = new CustomClaimsTransformation(cache, client);
            var identity = new ClaimsIdentity([new Claim("sub", Subject.ToString()), new Claim("iat", issuedAt)], "Test");
            var principal = await transformer.TransformAsync(new ClaimsPrincipal(identity));
            return principal.FindAll(Permissions.ClaimType).Select(claim => claim.Value).ToArray();
        }

        Assert.Equal(store.Grants, await TransformAsync("100"));
        Assert.Equal(store.Grants, await TransformAsync("100"));
        Assert.Equal(1, requests - initialRequests);
        Assert.Equal(store.Grants, await TransformAsync("200"));
        Assert.Equal(2, requests - initialRequests);

        store.Grants = [];
        await app.Services.GetRequiredService<HybridCache>().RemoveByTagAsync($"permissions/{Subject}");
        await cache.RemoveByTagAsync($"permissions/{Subject}");
        Assert.Empty(await TransformAsync("100"));
        Assert.Empty(await TransformAsync("200"));
        Assert.Equal(4, requests - initialRequests);
    }

    private sealed class TestPermissionStore : IPermissionStore
    {
        public List<string> Grants { get; set; } = [Permissions.GetProducts];

        public Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken)
        {
            Assert.Equal(Subject, userId);
            return Task.FromResult(Grants);
        }
    }

    private sealed class TestHandler(IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger, UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            if (Request.Headers.Authorization != "Bearer test")
            {
                return Task.FromResult(AuthenticateResult.NoResult());
            }

            var identity = new ClaimsIdentity([
                new Claim(ClaimTypes.NameIdentifier, Subject.ToString()),
                new Claim(Permissions.ClaimType, Permissions.DeleteProduct),
            ], Scheme.Name);
            var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
            return Task.FromResult(AuthenticateResult.Success(ticket));
        }
    }
}
