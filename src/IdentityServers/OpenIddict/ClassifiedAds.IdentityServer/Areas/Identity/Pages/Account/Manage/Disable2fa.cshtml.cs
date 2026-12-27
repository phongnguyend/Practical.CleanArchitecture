using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

public class Disable2faModel : MfaChangeModel
{
    private readonly UserManager<User> _userManager;
    private readonly ILogger<Disable2faModel> _logger;

    public Disable2faModel(
        UserManager<User> userManager,
        SignInManager<User> signInManager,
        ILogger<Disable2faModel> logger)
        : base(signInManager)
    {
        _userManager = userManager;
        _logger = logger;
    }

    [TempData]
    public string StatusMessage { get; set; }

    public async Task<IActionResult> OnGet()
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null)
        {
            return NotFound();
        }

        if (!await _userManager.GetTwoFactorEnabledAsync(user))
        {
            return RedirectToPage("./TwoFactorAuthentication");
        }

        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        var user = await _userManager.GetUserAsync(User);
        if (user == null)
        {
            return NotFound();
        }

        if (!await ConfirmPasswordAsync(user) || !await ClearAuthenticatorAsync(user))
        {
            return Page();
        }

        _logger.LogInformation("User with ID '{UserId}' has disabled 2fa.", _userManager.GetUserId(User));
        StatusMessage = "Two-factor authentication is disabled. Your old key and recovery codes have been removed.";
        return RedirectToPage("./TwoFactorAuthentication");
    }
}