using ClassifiedAds.Services.Identity.Grpc;
using Grpc.Core;
using Grpc.Net.Client;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http.Headers;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Web.Authorization;

internal sealed class GrpcPermissionStore : IPermissionStore
{
    private readonly IHttpContextAccessor _accessor;
    private readonly User.UserClient _client;

    public GrpcPermissionStore([FromKeyedServices(nameof(GrpcPermissionStore))] GrpcChannel channel, IHttpContextAccessor accessor)
    {
        _accessor = accessor;
        _client = new User.UserClient(channel);
    }

    public async Task<List<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (_accessor.HttpContext is not HttpContext http ||
            !AuthenticationHeaderValue.TryParse(http.Request.Headers.Authorization, out var token) ||
            !token.Scheme.Equals("Bearer", StringComparison.OrdinalIgnoreCase))
        {
            return [];
        }

        var headers = new Metadata { { "authorization", token.ToString() } };
        var request = new GetUserPermissionsRequest { UserId = userId.ToString() };
        try
        {
            var response = await _client.GetUserPermissionsAsync(request, headers, cancellationToken: cancellationToken);
            return response.Permissions.ToList();
        }
        catch (RpcException ex) when (ex.StatusCode is StatusCode.Unauthenticated or StatusCode.PermissionDenied)
        {
            return [];
        }
    }
}
