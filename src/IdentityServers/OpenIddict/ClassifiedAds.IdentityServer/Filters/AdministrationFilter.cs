using ClassifiedAds.Application;
using ClassifiedAds.Application.Users.Queries;
using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Filters;

public sealed class AdministrationFilter(Dispatcher dispatcher, UserManager<User> users) : IAsyncAuthorizationFilter
{
    private Task<bool> _membership;

    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        if (!await IsAllowedAsync(context.HttpContext.User))
        {
            context.Result = new ViewResult { ViewName = "AccessDenied", StatusCode = 403 };
        }
    }

    public Task<bool> IsAllowedAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity?.IsAuthenticated != true || !Guid.TryParse(users.GetUserId(principal), out var id))
        {
            return Task.FromResult(false);
        }

        return _membership ??= HasRoleAsync(id);
    }

    private async Task<bool> HasRoleAsync(Guid id)
    {
        var user = await dispatcher.DispatchAsync(new GetUserQuery
        {
            Id = id,
            IncludeRoles = true,
            AsNoTracking = true,
        });

        return user?.UserRoles.Any(link => link.Role.Name == "Global Administrator") == true;
    }
}
