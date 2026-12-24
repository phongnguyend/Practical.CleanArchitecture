using ClassifiedAds.Infrastructure.Web.Authorization.Policies;
using Microsoft.AspNetCore.Builder;

namespace ClassifiedAds.Infrastructure.Web.Authorization;

public static class PermissionEndpointExtensions
{
    public static TBuilder RequirePermission<TBuilder>(this TBuilder builder, string permission)
        where TBuilder : IEndpointConventionBuilder
    {
        return builder.RequireAuthorization(CustomAuthorizationPolicyProvider.PermissionPrefix + permission);
    }
}
