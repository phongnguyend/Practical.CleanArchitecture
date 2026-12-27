using ClassifiedAds.IdentityServer.Models;
using Microsoft.AspNetCore.Mvc;
using OpenIddict.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Controllers;

public class ApplicationsController(IOpenIddictApplicationManager manager) : AdministrationController
{
    public async Task<IActionResult> Index(CancellationToken ct)
    {
        var rows = new List<RegistrationRow>();
        await foreach (var item in manager.ListAsync(cancellationToken: ct))
        {
            rows.Add(new RegistrationRow(
                await manager.GetIdAsync(item, ct),
                await manager.GetClientIdAsync(item, ct),
                await manager.GetDisplayNameAsync(item, ct),
                await manager.GetClientTypeAsync(item, ct)));
        }

        return View(rows.OrderBy(row => row.Name));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(string id, CancellationToken ct)
    {
        if (id == null)
        {
            return View(new RegistrationInput
            {
                Permissions = string.Join(Environment.NewLine,
                    OpenIddictConstants.Permissions.Endpoints.Authorization,
                    OpenIddictConstants.Permissions.Endpoints.Token,
                    OpenIddictConstants.Permissions.GrantTypes.AuthorizationCode,
                    OpenIddictConstants.Permissions.ResponseTypes.Code),
            });
        }

        var item = await manager.FindByIdAsync(id, ct);
        if (item == null)
        {
            return NotFound();
        }

        return View(new RegistrationInput
        {
            Id = id,
            Name = await manager.GetClientIdAsync(item, ct),
            DisplayName = await manager.GetDisplayNameAsync(item, ct),
            RedirectUris = string.Join(Environment.NewLine, await manager.GetRedirectUrisAsync(item, ct)),
            PostLogoutRedirectUris = string.Join(Environment.NewLine, await manager.GetPostLogoutRedirectUrisAsync(item, ct)),
            Permissions = string.Join(Environment.NewLine, await manager.GetPermissionsAsync(item, ct)),
        });
    }

    [HttpPost]
    public async Task<IActionResult> Edit(RegistrationInput input, CancellationToken ct)
    {
        var descriptor = new OpenIddictApplicationDescriptor();
        object item = null;
        if (input.Id != null)
        {
            item = await manager.FindByIdAsync(input.Id, ct);
            if (item == null)
            {
                return NotFound();
            }

            await manager.PopulateAsync(descriptor, item, ct);
        }
        else
        {
            descriptor.ClientType = OpenIddictConstants.ClientTypes.Public;
            descriptor.Requirements.Add(OpenIddictConstants.Requirements.Features.ProofKeyForCodeExchange);
        }

        SetUris(descriptor.RedirectUris, input.RedirectUris, nameof(input.RedirectUris));
        SetUris(descriptor.PostLogoutRedirectUris, input.PostLogoutRedirectUris, nameof(input.PostLogoutRedirectUris));
        descriptor.Permissions.Clear();
        descriptor.Permissions.UnionWith(Lines(input.Permissions));
        descriptor.ClientId = input.Name?.Trim();
        descriptor.DisplayName = input.DisplayName;
        if (!ModelState.IsValid)
        {
            return View(input);
        }

        try
        {
            if (item == null)
            {
                await manager.CreateAsync(descriptor, ct);
            }
            else
            {
                await manager.UpdateAsync(item, descriptor, ct);
            }
        }
        catch (OpenIddictExceptions.ValidationException error)
        {
            foreach (var result in error.Results)
            {
                ModelState.AddModelError(string.Empty, result.ErrorMessage);
            }

            return View(input);
        }

        return RedirectToAction(nameof(Index));
    }

    private static string[] Lines(string values)
    {
        return (values ?? string.Empty).Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
    }

    private void SetUris(ISet<Uri> target, string values, string field)
    {
        target.Clear();
        foreach (var value in Lines(values))
        {
            if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || !string.IsNullOrEmpty(uri.Fragment))
            {
                ModelState.AddModelError(field, "Enter one absolute URI per line without fragments.");
                continue;
            }

            target.Add(uri);
        }
    }

    [HttpGet]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        var item = await manager.FindByIdAsync(id, ct);
        return item == null ? NotFound() : View(new RegistrationInput { Id = id, Name = await manager.GetClientIdAsync(item, ct) });
    }

    [HttpPost]
    [ActionName(nameof(Delete))]
    public async Task<IActionResult> ConfirmDelete(string id, CancellationToken ct)
    {
        var item = await manager.FindByIdAsync(id, ct);
        if (item == null)
        {
            return NotFound();
        }

        await manager.DeleteAsync(item, ct);
        return RedirectToAction(nameof(Index));
    }
}
