using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace ReverseProxy.Yarp.Controllers;

public class AuthenticationController : ControllerBase
{
    private readonly IAntiforgery _forgeryService;

    public AuthenticationController(IAntiforgery forgeryService)
    {
        _forgeryService = forgeryService;
    }

    [HttpGet("/login")]
    public async Task LoginAsync(string returnUrl, bool reauthenticate = false)
    {
        if (!reauthenticate && HttpContext.User.Identity?.IsAuthenticated == true)
        {
            Response.Redirect(Url.Content("~/").ToString());
        }
        else
        {
            await HttpContext.ChallengeAsync(OpenIdConnectDefaults.AuthenticationScheme, new OpenIdConnectChallengeProperties
            {
                Prompt = reauthenticate ? "login" : null,
                RedirectUri = Url.IsLocalUrl(returnUrl) ? returnUrl : "/"
            });
        }
    }

    [HttpGet("/logout")]
    public async Task LogoutAsync()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignOutAsync(OpenIdConnectDefaults.AuthenticationScheme);
    }

    private static object TokenDates(string? value, DateTimeOffset? expiry = null)
    {
        long? issuedAt = null;
        long? expiresAt = expiry?.ToUnixTimeMilliseconds();
        if (!string.IsNullOrEmpty(value) && new JsonWebTokenHandler().CanReadToken(value))
        {
            try
            {
                var token = new JsonWebToken(value);
                if (token.TryGetPayloadValue<long>("iat", out var issued))
                {
                    issuedAt = issued * 1000;
                }

                if (token.TryGetPayloadValue<long>("exp", out var expires))
                {
                    expiresAt = expires * 1000;
                }
            }
            catch (ArgumentException)
            {
                // Opaque tokens may not expose timestamps.
            }
        }

        return new { issuedAt, expiresAt };
    }

    [HttpGet("/userinfor")]
    public async Task<IActionResult> UserInfor()
    {
        if (HttpContext.User.Identity?.IsAuthenticated ?? false)
        {
            var tokens = _forgeryService.GetAndStoreTokens(HttpContext);
            HttpContext.Response.Cookies.Append("PHONG-XSRF-TOKEN", tokens.RequestToken!, new CookieOptions { HttpOnly = false });

            var access = await HttpContext.GetTokenAsync("access_token");
            var refresh = await HttpContext.GetTokenAsync("refresh_token");
            var expires = await HttpContext.GetTokenAsync("expires_at");
            return Ok(new
            {
                Id = "",
                FirstName = "Phong",
                LastName = "Nguyen",
                TokenTimes = new
                {
                    Access = TokenDates(access, DateTimeOffset.TryParse(expires, out var expiry) ? expiry : null),
                    Refresh = string.IsNullOrEmpty(refresh) ? null : TokenDates(refresh),
                },
                Timestamp = DateTimeOffset.Now
            });
        }
        else
        {
            return Unauthorized();
        }
    }
}
