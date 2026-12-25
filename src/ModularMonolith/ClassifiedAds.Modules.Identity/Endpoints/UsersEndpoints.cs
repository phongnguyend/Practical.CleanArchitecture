using ClassifiedAds.Application;
using ClassifiedAds.Contracts.Notification.DTOs;
using ClassifiedAds.Contracts.Notification.Services;
using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.CrossCuttingConcerns.DateTimes;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Infrastructure.Web.MinimalApis;
using ClassifiedAds.Modules.Identity.Commands.Users;
using ClassifiedAds.Modules.Identity.ConfigurationOptions;
using ClassifiedAds.Modules.Identity.Entities;
using ClassifiedAds.Modules.Identity.Models;
using ClassifiedAds.Modules.Identity.Persistence;
using ClassifiedAds.Modules.Identity.Queries;
using ClassifiedAds.Modules.Identity.Queries.Roles;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Web;

namespace ClassifiedAds.Modules.Identity.Endpoints;

public class UsersEndpoints
{
    public static void Map(IEndpointRouteBuilder builder)
    {
        builder.MapGet("api/users/{id:guid}/roles", GetRoles)
            .WithTags("Users")
            .RequirePermission(Permissions.GetUser)
            .RequirePermission(Permissions.GetRoles);

        builder.MapGet("api/users", Get)
            .WithTags("Users")
            .WithName("Users_Get")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetUsers)
            .Produces<IEnumerable<User>>(StatusCodes.Status200OK);

        builder.MapGet("api/users/{id}", GetById)
            .WithTags("Users")
            .WithName("Users_GetById")
            .RequireAuthorization()
            .RequirePermission(Permissions.GetUser)
            .Produces<User>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapGet("api/users/{id:guid}/auditlogs", GetAuditLogs)
            .WithTags("Users")
            .WithName("Users_GetAuditLogs")
            .RequirePermission(Permissions.GetUser)
            .Produces<IEnumerable<UserAuditEntryModel>>(StatusCodes.Status200OK);

        builder.MapPost("api/users", Post)
            .WithTags("Users")
            .WithName("Users_Post")
            .RequireAuthorization()
            .RequirePermission(Permissions.AddUser)
            .AddEndpointFilter<ModelValidationFilter<UserModel>>()
            .ProducesValidationProblem()
            .Produces<User>(StatusCodes.Status201Created);

        builder.MapPut("api/users/{id}", Put)
            .WithTags("Users")
            .WithName("Users_Put")
            .RequireAuthorization()
            .RequirePermission(Permissions.UpdateUser)
            .AddEndpointFilter<ModelValidationFilter<UserModel>>()
            .ProducesValidationProblem()
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapPut("api/users/{id}/password", SetPassword)
            .WithTags("Users")
            .WithName("Users_SetPassword")
            .RequireAuthorization()
            .RequirePermission(Permissions.SetPassword)
            .AddEndpointFilter<ModelValidationFilter<SetPasswordModel>>()
            .ProducesValidationProblem()
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapDelete("api/users/{id}", Delete)
            .WithTags("Users")
            .WithName("Users_Delete")
            .RequireAuthorization()
            .RequirePermission(Permissions.DeleteUser)
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound);

        builder.MapPost("api/users/{id}/passwordresetemail", SendResetPasswordEmail)
            .WithTags("Users")
            .WithName("Users_SendResetPasswordEmail")
            .RequireAuthorization()
            .RequirePermission(Permissions.SendResetPasswordEmail)
            .Produces(StatusCodes.Status200OK);

        builder.MapPost("api/users/{id}/emailaddressconfirmation", SendConfirmationEmailAddressEmail)
            .WithTags("Users")
            .WithName("Users_SendConfirmationEmailAddressEmail")
            .RequireAuthorization()
            .RequirePermission(Permissions.SendConfirmationEmailAddressEmail)
            .Produces(StatusCodes.Status200OK);
    }

    private static async Task<IResult> GetRoles(Guid id, [FromServices] Dispatcher dispatcher)
    {
        var user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id, IncludeRoles = true, AsNoTracking = true });
        if (user == null)
        {
            return Results.NotFound();
        }

        return Results.Ok(user.UserRoles.OrderBy(link => link.Role.Name).Select(link => new { link.Role.Id, link.Role.Name }));
    }

    private static async Task<IResult> Get([FromServices] Dispatcher dispatcher)
    {
        var users = await dispatcher.DispatchAsync(new GetUsersQuery());
        var model = users.ToModels();
        return Results.Ok(model);
    }

    private static async Task<IResult> GetAuditLogs(Guid id, [FromServices] Dispatcher dispatcher)
    {
        var entries = await dispatcher.DispatchAsync(new GetUserAuditLogsQuery { Id = id });
        return Results.Ok(entries);
    }

    private static async Task<IResult> GetById(Guid id,
        [FromServices] Dispatcher dispatcher)
    {
        var user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id, AsNoTracking = true });
        var model = user.ToModel();
        return Results.Ok(model);
    }

    private static async Task<IResult> Post([FromBody] UserModel model,
        [FromServices] UserManager<User> userManager)
    {
        User user = new User
        {
            UserName = model.UserName,
            NormalizedUserName = model.UserName.ToUpper(),
            Email = model.Email,
            NormalizedEmail = model.Email.ToUpper(),
            EmailConfirmed = model.EmailConfirmed,
            PhoneNumber = model.PhoneNumber,
            PhoneNumberConfirmed = model.PhoneNumberConfirmed,
            TwoFactorEnabled = model.TwoFactorEnabled,
            LockoutEnabled = model.LockoutEnabled,
            LockoutEnd = model.LockoutEnd,
            AccessFailedCount = model.AccessFailedCount,
        };

        _ = await userManager.CreateAsync(user);

        model = user.ToModel();
        return Results.Created($"/api/users/{model.Id}", model);
    }

    private static async Task<IResult> Put(Guid id, [FromBody] UserModel model,
        [FromServices] Dispatcher dispatcher,
        [FromServices] UserManager<User> userManager,
        [FromServices] IdentityDbContext db, CancellationToken ct)
    {
        await using var transaction = model.LockoutEnabled && model.LockoutEnd > DateTimeOffset.UtcNow
            ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
            : null;
        if (transaction != null && await PermissionEndpoints.IsLastAdministrator(id, db, ct))
        {
            return Results.Conflict("Assign another Global Administrator before locking this account.");
        }

        User user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id });

        user.UserName = model.UserName;
        user.NormalizedUserName = model.UserName.ToUpper();
        user.Email = model.Email;
        user.NormalizedEmail = model.Email.ToUpper();
        user.EmailConfirmed = model.EmailConfirmed;
        user.PhoneNumber = model.PhoneNumber;
        user.PhoneNumberConfirmed = model.PhoneNumberConfirmed;
        user.TwoFactorEnabled = model.TwoFactorEnabled;
        user.LockoutEnabled = model.LockoutEnabled;
        user.LockoutEnd = model.LockoutEnd;
        user.AccessFailedCount = model.AccessFailedCount;

        _ = await userManager.UpdateAsync(user);
        if (transaction != null)
        {
            await transaction.CommitAsync(ct);
        }

        model = user.ToModel();
        return Results.Ok(model);
    }

    private static async Task<IResult> SetPassword(Guid id, [FromBody] SetPasswordModel model,
        [FromServices] Dispatcher dispatcher,
        [FromServices] UserManager<User> userManager)
    {
        User user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id });

        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        var rs = await userManager.ResetPasswordAsync(user, token, model.Password);

        if (rs.Succeeded)
        {
            return Results.Ok();
        }

        return Results.BadRequest(rs.Errors);
    }

    private static async Task<IResult> Delete(Guid id,
        [FromServices] Dispatcher dispatcher, [FromServices] HybridCache cache,
        [FromServices] IdentityDbContext db, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        if (await PermissionEndpoints.IsLastAdministrator(id, db, ct))
        {
            return Results.Conflict("Assign another Global Administrator before deleting this account.");
        }

        var user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id });
        await dispatcher.DispatchAsync(new DeleteUserCommand { User = user });
        await transaction.CommitAsync(ct);
        await cache.RemoveByTagAsync($"permissions/{id}");

        return Results.Ok();
    }

    private static async Task<IResult> SendResetPasswordEmail(Guid id,
        [FromServices] Dispatcher dispatcher,
        [FromServices] UserManager<User> userManager,
        [FromServices] IEmailMessageService emailMessageService,
        [FromServices] IOptionsSnapshot<IdentityModuleOptions> moduleOptions)
    {
        User user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id });

        if (user != null)
        {
            var token = await userManager.GeneratePasswordResetTokenAsync(user);
            var resetUrl = $"{moduleOptions.Value.IdentityServer.Authority}/Account/ResetPassword?token={HttpUtility.UrlEncode(token)}&email={user.Email}";

            await emailMessageService.CreateEmailMessageAsync(new EmailMessageDTO
            {
                From = "phong@gmail.com",
                Tos = user.Email,
                Subject = "Forgot Password",
                Body = string.Format("Reset Url: {0}", resetUrl),
            });
        }
        else
        {
            // email user and inform them that they do not have an account
        }

        return Results.Ok();
    }

    private static async Task<IResult> SendConfirmationEmailAddressEmail(Guid id,
        [FromServices] Dispatcher dispatcher,
        [FromServices] UserManager<User> userManager,
        [FromServices] IEmailMessageService emailMessageService,
        [FromServices] IOptionsSnapshot<IdentityModuleOptions> moduleOptions)
    {
        User user = await dispatcher.DispatchAsync(new GetUserQuery { Id = id });

        if (user != null)
        {
            var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

            var confirmationEmail = $"{moduleOptions.Value.IdentityServer.Authority}/Account/ConfirmEmailAddress?token={HttpUtility.UrlEncode(token)}&email={user.Email}";

            await emailMessageService.CreateEmailMessageAsync(new EmailMessageDTO
            {
                From = "phong@gmail.com",
                Tos = user.Email,
                Subject = "Confirmation Email",
                Body = string.Format("Confirmation Email: {0}", confirmationEmail),
            });
        }
        else
        {
            // email user and inform them that they do not have an account
        }

        return Results.Ok();
    }
}
