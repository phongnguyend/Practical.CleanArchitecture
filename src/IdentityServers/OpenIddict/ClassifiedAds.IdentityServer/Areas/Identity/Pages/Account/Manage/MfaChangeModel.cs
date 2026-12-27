using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using System.ComponentModel.DataAnnotations;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public abstract class MfaChangeModel(SignInManager<User> signInManager) : PageModel
{
    [BindProperty]
    [Required]
    [DataType(DataType.Password)]
    [Display(Name = "Current password")]
    public string CurrentPassword { get; set; }

    protected async Task<bool> ConfirmPasswordAsync(User user)
    {
        if (!ModelState.IsValid)
        {
            return false;
        }

        var result = await signInManager.CheckPasswordSignInAsync(user, CurrentPassword, lockoutOnFailure: true);
        if (!result.Succeeded)
        {
            ModelState.AddModelError(nameof(CurrentPassword), "Could not verify your password. Check it or try again later.");
        }

        return result.Succeeded;
    }

    protected async Task<bool> ClearAuthenticatorAsync(User user)
    {
        var users = signInManager.UserManager;
        if (!(await users.SetTwoFactorEnabledAsync(user, false)).Succeeded)
        {
            ModelState.AddModelError(string.Empty, "Could not finish resetting your authenticator. Check your two-factor settings.");
            return false;
        }

        await signInManager.ForgetTwoFactorClientAsync();
        await signInManager.RefreshSignInAsync(user);
        return true;
    }
}
