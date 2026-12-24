using ClassifiedAds.Application;
using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Configuration.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace ClassifiedAds.Services.Configuration.Endpoints;

public static class ConfigurationGroupsEndpoints
{
    public sealed class GroupModel
    {
        public string Name { get; set; }
    }

    public static void Map(IEndpointRouteBuilder builder)
    {
        builder.MapGet("api/configurationgroups", Get).RequirePermission(Permissions.GetConfigurationEntries);
        builder.MapGet("api/configurationgroups/{id:guid}", GetById).RequirePermission(Permissions.GetConfigurationEntry);
        builder.MapPost("api/configurationgroups", Create).RequirePermission(Permissions.AddConfigurationEntry);
        builder.MapPut("api/configurationgroups/{id:guid}", Update).RequirePermission(Permissions.UpdateConfigurationEntry);
        builder.MapDelete("api/configurationgroups/{id:guid}", Delete).RequirePermission(Permissions.DeleteConfigurationEntry);
    }

    internal static async Task<IResult> ValidateGroup(Guid groupId, Dispatcher dispatcher)
    {
        if (groupId == Guid.Empty)
        {
            return Results.BadRequest(new { message = "Select a configuration group." });
        }

        var group = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationGroup> { Id = groupId });
        return group == null ? Results.NotFound(new { message = "Configuration group not found." }) : null;
    }

    private static async Task<IResult> Get(Dispatcher dispatcher)
    {
        var groups = await dispatcher.DispatchAsync(new GetEntititesQuery<ConfigurationGroup>());
        return Results.Ok(groups.OrderBy(x => x.Name).Select(x => new { x.Id, x.Name }));
    }

    private static async Task<IResult> GetById(Guid id, Dispatcher dispatcher)
    {
        var group = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationGroup> { Id = id });
        return group == null ? Results.NotFound() : Results.Ok(new { group.Id, group.Name });
    }

    private static Task<IResult> Create(GroupModel model, Dispatcher dispatcher) => Save(null, model, dispatcher);

    private static Task<IResult> Update(Guid id, GroupModel model, Dispatcher dispatcher) => Save(id, model, dispatcher);

    private static async Task<IResult> Save(Guid? id, GroupModel model, Dispatcher dispatcher)
    {
        var name = model.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 200)
        {
            return Results.BadRequest(new { message = "Group name is required and must be at most 200 characters." });
        }

        var groups = await dispatcher.DispatchAsync(new GetEntititesQuery<ConfigurationGroup>());
        if (groups.Any(x => x.Id != id && string.Equals(x.Name, name, StringComparison.OrdinalIgnoreCase)))
        {
            return Results.Conflict(new { message = "A configuration group with this name already exists." });
        }

        var group = id.HasValue ? groups.SingleOrDefault(x => x.Id == id) : new ConfigurationGroup();
        if (group == null)
        {
            return Results.NotFound();
        }

        group.Name = name;
        await dispatcher.DispatchAsync(new AddOrUpdateEntityCommand<ConfigurationGroup>(group));
        var result = new { group.Id, group.Name };
        return id.HasValue ? Results.Ok(result) : Results.Created($"/api/configurationgroups/{group.Id}", result);
    }

    private static async Task<IResult> Delete(Guid id, Dispatcher dispatcher)
    {
        var group = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationGroup> { Id = id });
        if (group == null)
        {
            return Results.NotFound();
        }

        var entries = await dispatcher.DispatchAsync(new GetEntititesQuery<ConfigurationEntry>());
        if (entries.Any(x => x.GroupId == id))
        {
            return Results.Conflict(new { message = "Move or delete the entries in this group before deleting it." });
        }

        await dispatcher.DispatchAsync(new DeleteEntityCommand<ConfigurationGroup> { Entity = group });
        return Results.NoContent();
    }
}
