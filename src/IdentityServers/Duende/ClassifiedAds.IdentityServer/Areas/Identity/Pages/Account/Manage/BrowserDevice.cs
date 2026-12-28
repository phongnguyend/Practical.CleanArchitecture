using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Persistence;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using System;
using System.Security.Claims;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

public static class BrowserDevice
{
    private const string CookieName = "__Host-ClassifiedAds.Device";

    public static Guid Identifier(HttpRequest request) =>
        Guid.TryParse(request.Cookies[CookieName], out var id) ? id : Guid.Empty;

    public static async Task RegisterAsync(CookieSignedInContext context)
    {
        var subject = context.Principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? context.Principal.FindFirstValue("sub");
        if (!Guid.TryParse(subject, out var userId))
        {
            return;
        }

        var http = context.HttpContext;
        var identifier = Identifier(http.Request);
        if (identifier == Guid.Empty)
        {
            identifier = Guid.NewGuid();
        }

        var agent = http.Request.Headers.UserAgent.ToString();
        var browser = agent switch
        {
            _ when agent.Contains("Edg/") => "Edge",
            _ when agent.Contains("Firefox/") => "Firefox",
            _ when agent.Contains("Chrome/") => "Chrome",
            _ when agent.Contains("Safari/") => "Safari",
            _ => "Browser",
        };
        var os = agent switch
        {
            _ when agent.Contains("Android") => "Android",
            _ when agent.Contains("iPhone") || agent.Contains("iPad") => "iOS",
            _ when agent.Contains("Windows") => "Windows",
            _ when agent.Contains("Macintosh") => "macOS",
            _ when agent.Contains("Linux") => "Linux",
            _ => null,
        };

        try
        {
            // Keep device metadata separate from the sign-in transaction.
            await using var scope = http.RequestServices.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<AdsDbContext>();
            await db.RegisterDeviceAsync(new UserDevice
            {
                UserId = userId,
                DeviceIdentifier = identifier,
                DeviceName = os == null ? browser : $"{browser} on {os}",
                DeviceType = "Browser",
                ApplicationName = "Identity Server",
                OperatingSystem = os,
                Browser = browser,
                LastIpAddress = http.Connection.RemoteIpAddress?.ToString(),
            }, http.RequestAborted);

            http.Response.Cookies.Append(CookieName, identifier.ToString(), new CookieOptions
            {
                Secure = true,
                HttpOnly = true,
                SameSite = SameSiteMode.Lax,
                Path = "/",
                MaxAge = TimeSpan.FromDays(365),
            });
        }
        catch (Exception exception) when (!http.RequestAborted.IsCancellationRequested)
        {
            http.RequestServices.GetRequiredService<ILogger<DevicesModel>>()
                .LogWarning(exception, "Unable to register the sign-in browser.");
        }
    }
}
