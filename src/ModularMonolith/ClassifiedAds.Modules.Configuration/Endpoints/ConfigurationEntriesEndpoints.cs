using ClassifiedAds.Application;
using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.CrossCuttingConcerns.Excel;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Infrastructure.Web.MinimalApis;
using ClassifiedAds.Modules.Configuration.ConfigurationOptions;
using ClassifiedAds.Modules.Configuration.Entities;
using ClassifiedAds.Modules.Configuration.Excel;
using ClassifiedAds.Modules.Configuration.Models;
using CryptographyHelper;
using CryptographyHelper.AsymmetricAlgorithms;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Mime;
using System.Threading.Tasks;

namespace ClassifiedAds.Modules.Configuration.Endpoints;

public class ConfigurationEntriesEndpoints
{
    public static void Map(IEndpointRouteBuilder builder)
    {
        ConfigurationGroupsEndpoints.Map(builder);

        builder.MapGet("api/configurationgroups/{groupId:guid}/entries", Get)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_Get")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetConfigurationEntries)
            .Produces<IEnumerable<ConfigurationEntryModel>>(StatusCodes.Status200OK);

        builder.MapGet("api/configurationgroups/{groupId:guid}/entries/{id}", GetById)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_GetById")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetConfigurationEntry)
            .Produces<ConfigurationEntryModel>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapPost("api/configurationgroups/{groupId:guid}/entries", Post)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_Post")
            .RequireAuthorization()
            .RequirePermission(Permissions.AddConfigurationEntry)
            .AddEndpointFilter<ModelValidationFilter<ConfigurationEntryModel>>()
            .ProducesValidationProblem()
            .Produces<ConfigurationEntryModel>(StatusCodes.Status201Created);

        builder.MapPut("api/configurationgroups/{groupId:guid}/entries/{id}", Put)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_Put")
            .RequireAuthorization()
            .RequirePermission(Permissions.UpdateConfigurationEntry)
            .AddEndpointFilter<ModelValidationFilter<ConfigurationEntryModel>>()
            .ProducesValidationProblem()
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapDelete("api/configurationgroups/{groupId:guid}/entries/{id}", Delete)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_Delete")
            .RequireAuthorization()
            .RequirePermission(Permissions.DeleteConfigurationEntry)
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapGet("api/configurationgroups/{groupId:guid}/entries/ExportAsExcel", ExportAsExcel)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_ExportAsExcel")
            .RequirePermission(Permissions.GetConfigurationEntries)
            .Produces(StatusCodes.Status200OK);

        builder.MapPost("api/configurationgroups/{groupId:guid}/entries/ImportExcel", ImportExcel)
            .WithTags("ConfigurationEntries")
            .WithName("ConfigurationEntries_ImportExcel")
            .RequirePermission(Permissions.AddConfigurationEntry)
            .AddEndpointFilter<ModelValidationFilter<UploadFileModel>>()
            .ProducesValidationProblem()
            .DisableAntiforgery()
            .Produces(StatusCodes.Status200OK);
    }

    private static async Task<IResult> Get([FromServices] Dispatcher dispatcher, Guid groupId)
    {
        var groupError = await ConfigurationGroupsEndpoints.ValidateGroup(groupId, dispatcher);
        if (groupError != null)
        {
            return groupError;
        }

        var entities = await dispatcher.DispatchAsync(new GetEntititesQuery<ConfigurationEntry>());
        var model = entities.Where(x => x.GroupId == groupId).OrderBy(x => x.Key).ToModels();
        return Results.Ok(model);
    }

    private static async Task<IResult> GetById(Guid groupId, Guid id,
        [FromServices] Dispatcher dispatcher)
    {
        var entity = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationEntry> { Id = id, ThrowNotFoundIfNull = true });
        if (entity.GroupId != groupId)
        {
            return Results.NotFound();
        }

        var model = entity.ToModel();
        return Results.Ok(model);
    }

    private static async Task<IResult> Post(Guid groupId, [FromBody] ConfigurationEntryModel model,
        [FromServices] Dispatcher dispatcher,
        [FromServices] IOptionsSnapshot<ConfigurationModuleOptions> moduleOptions)
    {
        var groupError = await ConfigurationGroupsEndpoints.ValidateGroup(groupId, dispatcher);
        if (groupError != null)
        {
            return groupError;
        }

        if (model.GroupId != Guid.Empty && model.GroupId != groupId)
        {
            return Results.BadRequest(new { message = "The entry group must match the route group." });
        }

        model.GroupId = groupId;
        var entity = model.ToEntity();

        if (entity.IsSensitive)
        {
            var cert = moduleOptions.Value.Certificates.SettingsEncryption.FindCertificate();
            var encrypted = entity.Value.UseRSA(cert).Encrypt().ToBase64String();
            entity.Value = encrypted;
        }

        await dispatcher.DispatchAsync(new AddOrUpdateEntityCommand<ConfigurationEntry>(entity));
        model = entity.ToModel();
        return Results.Created($"/api/configurationgroups/{groupId}/entries/{model.Id}", model);
    }

    private static async Task<IResult> Put(Guid groupId, Guid id, [FromBody] ConfigurationEntryModel model,
        [FromServices] Dispatcher dispatcher,
        [FromServices] IOptionsSnapshot<ConfigurationModuleOptions> moduleOptions)
    {
        var groupError = await ConfigurationGroupsEndpoints.ValidateGroup(groupId, dispatcher);
        if (groupError != null)
        {
            return groupError;
        }

        var entity = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationEntry> { Id = id, ThrowNotFoundIfNull = true });
        if (entity.GroupId != groupId)
        {
            return Results.NotFound();
        }


        if (model.GroupId != Guid.Empty && model.GroupId != groupId)
        {
            return Results.BadRequest(new { message = "The entry group must match the route group." });
        }

        entity.GroupId = groupId;
        entity.Key = model.Key;
        entity.Value = model.Value;
        entity.Description = model.Description;
        entity.IsSensitive = model.IsSensitive;

        if (entity.IsSensitive)
        {
            var cert = moduleOptions.Value.Certificates.SettingsEncryption.FindCertificate();
            var encrypted = entity.Value.UseRSA(cert).Encrypt().ToBase64String();
            entity.Value = encrypted;
        }

        await dispatcher.DispatchAsync(new AddOrUpdateEntityCommand<ConfigurationEntry>(entity));

        model = entity.ToModel();

        return Results.Ok(model);
    }

    private static async Task<IResult> Delete(Guid groupId, Guid id,
        [FromServices] Dispatcher dispatcher)
    {
        var entity = await dispatcher.DispatchAsync(new GetEntityByIdQuery<ConfigurationEntry> { Id = id, ThrowNotFoundIfNull = true });
        if (entity.GroupId != groupId)
        {
            return Results.NotFound();
        }


        await dispatcher.DispatchAsync(new DeleteEntityCommand<ConfigurationEntry> { Entity = entity });

        return Results.Ok();
    }

    private static async Task<IResult> ExportAsExcel(Guid groupId, [FromServices] Dispatcher dispatcher,
        [FromServices] IExcelWriter<ExportConfigurationEntriesToExcel> configurationEntriesExcelWriter)
    {
        var groupError = await ConfigurationGroupsEndpoints.ValidateGroup(groupId, dispatcher);
        if (groupError != null)
        {
            return groupError;
        }

        var entries = (await dispatcher.DispatchAsync(new GetEntititesQuery<ConfigurationEntry>())).Where(x => x.GroupId == groupId).ToList();
        using var stream = new MemoryStream();
        await configurationEntriesExcelWriter.WriteAsync(new ExportConfigurationEntriesToExcel { ConfigurationEntries = entries }, stream);
        return Results.File(stream.ToArray(), MediaTypeNames.Application.Octet, "ConfigurationEntries.xlsx");
    }

    private static async Task<IResult> ImportExcel(Guid groupId, [FromForm] UploadFileModel model,
        [FromServices] Dispatcher dispatcher,
        [FromServices] IExcelReader<ImportConfigurationEntriesFromExcel> configurationEntriesExcelReader)
    {
        var groupError = await ConfigurationGroupsEndpoints.ValidateGroup(groupId, dispatcher);
        if (groupError != null)
        {
            return groupError;
        }

        using var stream = model.FormFile.OpenReadStream();
        var entries = await configurationEntriesExcelReader.ReadAsync(stream);

        foreach (var entry in entries.ConfigurationEntries)
        {
            entry.GroupId = groupId;
        }

        // Preserve the existing preview-only import behavior.
        return Results.Ok(entries.ConfigurationEntries);
    }
}
