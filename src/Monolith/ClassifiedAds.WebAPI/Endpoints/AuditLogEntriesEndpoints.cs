using ClassifiedAds.Application;
using ClassifiedAds.Application.AuditLogEntries.DTOs;
using ClassifiedAds.Application.AuditLogEntries.Queries;
using ClassifiedAds.Application.Common.DTOs;
using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.WebAPI.RateLimiterPolicies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ClassifiedAds.WebAPI.Endpoints;

public class AuditLogEntriesEndpoints
{
    public static void Map(IEndpointRouteBuilder builder)
    {
        builder.MapGet("api/auditlogentries", Get)
            .WithTags("AuditLogEntries")
            .WithName("AuditLogEntries_Get")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetAuditLogs)
            .RequireRateLimiting(RateLimiterPolicyNames.GetAuditLogsPolicy)
            .Produces<IEnumerable<AuditLogEntryDTO>>(StatusCodes.Status200OK);

        builder.MapGet("api/auditlogentries/paged", GetPaged)
            .WithTags("AuditLogEntries")
            .WithName("AuditLogEntries_GetPaged")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetAuditLogs)
            .Produces<Paged<AuditLogEntryDTO>>(StatusCodes.Status200OK);
    }

    private static async Task<IResult> Get([FromServices] Dispatcher dispatcher)
    {
        var logs = await dispatcher.DispatchAsync(new GetAuditEntriesQuery { });
        return Results.Ok(logs);
    }

    private static async Task<IResult> GetPaged([FromServices] Dispatcher dispatcher,
        int page = 0, int pageSize = 0)
    {
        var logs = await dispatcher.DispatchAsync(new GetPagedAuditEntriesQuery { Page = page, PageSize = pageSize });
        return Results.Ok(logs);
    }
}
