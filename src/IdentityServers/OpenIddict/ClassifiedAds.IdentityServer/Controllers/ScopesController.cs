using ClassifiedAds.IdentityServer.Models;
using Microsoft.AspNetCore.Mvc;
using OpenIddict.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Controllers;

public class ScopesController(IOpenIddictScopeManager manager) : AdministrationController
{
    public async Task<IActionResult> Index(CancellationToken ct)
    {
        var rows = new List<RegistrationRow>();
        await foreach (var item in manager.ListAsync(cancellationToken: ct))
        {
            rows.Add(new RegistrationRow(
                await manager.GetIdAsync(item, ct),
                await manager.GetNameAsync(item, ct),
                await manager.GetDisplayNameAsync(item, ct),
                string.Join(", ", await manager.GetResourcesAsync(item, ct))));
        }

        return View(rows.OrderBy(row => row.Name));
    }

    [HttpGet]
    public async Task<IActionResult> Edit(string id, CancellationToken ct)
    {
        if (id == null)
        {
            return View(new RegistrationInput());
        }

        var item = await manager.FindByIdAsync(id, ct);
        if (item == null)
        {
            return NotFound();
        }

        return View(new RegistrationInput
        {
            Id = id,
            Name = await manager.GetNameAsync(item, ct),
            DisplayName = await manager.GetDisplayNameAsync(item, ct),
            Resources = string.Join(Environment.NewLine, await manager.GetResourcesAsync(item, ct)),
        });
    }

    [HttpPost]
    public async Task<IActionResult> Edit(RegistrationInput input, CancellationToken ct)
    {
        var descriptor = new OpenIddictScopeDescriptor();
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

        descriptor.Resources.Clear();
        descriptor.Resources.UnionWith(Lines(input.Resources));
        descriptor.Name = input.Name?.Trim();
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

    [HttpGet]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        var item = await manager.FindByIdAsync(id, ct);
        return item == null ? NotFound() : View(new RegistrationInput { Id = id, Name = await manager.GetNameAsync(item, ct) });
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
