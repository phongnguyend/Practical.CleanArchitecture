using ClassifiedAds.IdentityServer.Models;
using Microsoft.AspNetCore.Mvc;
using OpenIddict.Abstractions;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Controllers;

public class AuthorizationsController(IOpenIddictAuthorizationManager manager, IOpenIddictApplicationManager applications)
    : AdministrationController
{
    public async Task<IActionResult> Index(CancellationToken ct, int pageNumber = 1)
    {
        const int pageSize = 50;
        if (pageNumber < 1 || pageNumber > int.MaxValue / pageSize)
        {
            return BadRequest();
        }

        ViewData["Page"] = pageNumber;
        var clients = new Dictionary<string, string>();
        await foreach (var client in applications.ListAsync(cancellationToken: ct))
        {
            clients[await applications.GetIdAsync(client, ct)] = await applications.GetClientIdAsync(client, ct);
        }

        var rows = new List<RegistrationRow>();
        await foreach (var grant in manager.ListAsync(pageSize + 1, (pageNumber - 1) * pageSize, ct))
        {
            var clientId = await manager.GetApplicationIdAsync(grant, ct);
            rows.Add(new RegistrationRow(
                await manager.GetIdAsync(grant, ct),
                await manager.GetSubjectAsync(grant, ct),
                clients.GetValueOrDefault(clientId ?? string.Empty, clientId),
                string.Join(", ", await manager.GetScopesAsync(grant, ct)),
                await manager.GetStatusAsync(grant, ct)));
        }

        if (rows.Count > pageSize)
        {
            rows.RemoveAt(pageSize);
            ViewData["HasNext"] = true;
        }

        return View(rows);
    }

    [HttpGet]
    public async Task<IActionResult> Revoke(string id, CancellationToken ct)
    {
        var grant = await manager.FindByIdAsync(id, ct);
        if (grant == null)
        {
            return NotFound();
        }

        return View(new RegistrationInput { Id = id, Name = await manager.GetSubjectAsync(grant, ct) });
    }

    [HttpPost]
    [ActionName(nameof(Revoke))]
    public async Task<IActionResult> ConfirmRevoke(string id, CancellationToken ct)
    {
        var grant = await manager.FindByIdAsync(id, ct);
        if (grant == null)
        {
            return NotFound();
        }

        if (!await manager.TryRevokeAsync(grant, ct))
        {
            ModelState.AddModelError(string.Empty, "Could not revoke this authorization. Refresh and try again.");
            return View("Revoke", new RegistrationInput { Id = id, Name = await manager.GetSubjectAsync(grant, ct) });
        }

        return RedirectToAction(nameof(Index));
    }
}
