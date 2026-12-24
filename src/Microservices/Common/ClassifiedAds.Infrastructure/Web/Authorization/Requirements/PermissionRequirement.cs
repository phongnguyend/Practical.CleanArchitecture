using ClassifiedAds.CrossCuttingConcerns.Authorization;
using Microsoft.AspNetCore.Authorization;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Web.Authorization.Requirements;

public class PermissionRequirement : IAuthorizationRequirement
{
    public string PermissionName { get; set; }
}

public sealed class PermissionRequirementHandler : AuthorizationHandler<PermissionRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated == true &&
            context.User.HasClaim(Permissions.ClaimType, requirement.PermissionName))
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }
}
