using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

[Authorize]
public class DevicesModel(AdsDbContext db, UserManager<User> users) : PageModel
{
    public List<UserDevice> Devices { get; private set; }

    public Guid CurrentBrowser => BrowserDevice.Identifier(Request);

    [TempData]
    public string StatusMessage { get; set; }

    public async Task<IActionResult> OnGetAsync()
    {
        if (!Guid.TryParse(users.GetUserId(User), out var userId))
        {
            return Unauthorized();
        }

        Devices = await db.DevicesFor(userId).AsNoTracking()
            .OrderBy(x => x.RevokedAt != null).ThenByDescending(x => x.LastSeenAt)
            .ToListAsync(HttpContext.RequestAborted);
        return Page();
    }

    public async Task<IActionResult> OnPostAsync(Guid id, string operation, string deviceName)
    {
        if (!Guid.TryParse(users.GetUserId(User), out var userId))
        {
            return Unauthorized();
        }

        var device = await db.DevicesFor(userId).SingleOrDefaultAsync(x => x.Id == id, HttpContext.RequestAborted);
        if (device == null)
        {
            return NotFound();
        }

        var now = DateTimeOffset.UtcNow;
        switch (operation)
        {
            case "rename" when device.RevokedAt == null:
                if (string.IsNullOrWhiteSpace(deviceName) || deviceName.Length > 100)
                {
                    StatusMessage = "Error: Enter a name of up to 100 characters.";
                    return RedirectToPage();
                }

                device.DeviceName = deviceName.Trim();
                StatusMessage = "Device renamed.";
                break;
            case "revoke" when device.RevokedAt == null:
                device.RevokedAt = now;
                StatusMessage = "Registration revoked.";
                break;
            case "restore" when device.RevokedAt != null:
                device.RevokedAt = null;
                StatusMessage = "Registration restored.";
                break;
            default:
                return BadRequest();
        }

        device.UpdatedDateTime = now;
        try
        {
            await db.SaveChangesAsync(HttpContext.RequestAborted);
        }
        catch (DbUpdateConcurrencyException)
        {
            StatusMessage = "Error: The registration changed. Review it and try again.";
        }

        return RedirectToPage();
    }
}
