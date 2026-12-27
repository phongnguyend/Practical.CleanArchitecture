using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

public class ResetAuthenticatorModel : MfaChangeModel
{
    private readonly UserManager<User> _userManager;
    private readonly ILogger<ResetAuthenticatorModel> _logger;

    public ResetAuthenticatorModel(
        UserManager<User> userManager,
        SignInManager<User> signInManager,
        ILogger<ResetAuthenticatorModel> logger)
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

        _logger.LogInformation("User with ID '{UserId}' has reset their authentication app key.", user.Id);

        StatusMessage = "Your authenticator app key has been reset, you will need to configure your authenticator app using the new key.";

        return RedirectToPage("./EnableAuthenticator");
    }
}