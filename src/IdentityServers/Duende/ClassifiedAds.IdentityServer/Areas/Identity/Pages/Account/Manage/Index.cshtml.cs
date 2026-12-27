using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

public class IndexModel(UserManager<User> userManager) : PageModel
{
    public string Username { get; private set; }

    public string Email { get; private set; }

    public string PhoneNumber { get; private set; }

    public bool TwoFactorEnabled { get; private set; }

    public async Task<IActionResult> OnGetAsync()
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return NotFound();
        }

        Username = await userManager.GetUserNameAsync(user);
        Email = await userManager.GetEmailAsync(user);
        PhoneNumber = await userManager.GetPhoneNumberAsync(user);
        TwoFactorEnabled = await userManager.GetTwoFactorEnabledAsync(user);
        return Page();
    }
}
