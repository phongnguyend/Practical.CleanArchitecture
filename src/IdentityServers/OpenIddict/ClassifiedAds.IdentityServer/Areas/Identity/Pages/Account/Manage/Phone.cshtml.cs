using ClassifiedAds.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using System.ComponentModel.DataAnnotations;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Areas.Identity.Pages.Account.Manage;

public class PhoneModel(UserManager<User> userManager, SignInManager<User> signInManager) : PageModel
{
    public string CurrentNumber { get; private set; }

    public bool IsConfirmed { get; private set; }

    [TempData]
    public string StatusMessage { get; set; }

    [BindProperty]
    [Phone(ErrorMessage = "Enter a valid phone number.")]
    [Display(Name = "Phone number")]
    public string PhoneNumber { get; set; }

    public async Task<IActionResult> OnGetAsync()
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return NotFound();
        }

        await LoadAsync(user);
        PhoneNumber = CurrentNumber;
        return Page();
    }

    public async Task<IActionResult> OnPostAsync()
    {
        if (string.IsNullOrWhiteSpace(PhoneNumber))
        {
            ModelState.AddModelError(nameof(PhoneNumber), "Enter a phone number.");
        }

        return await SaveAsync(PhoneNumber?.Trim());
    }

    public Task<IActionResult> OnPostRemoveAsync()
    {
        return SaveAsync(null);
    }

    private async Task LoadAsync(User user)
    {
        CurrentNumber = await userManager.GetPhoneNumberAsync(user);
        IsConfirmed = await userManager.IsPhoneNumberConfirmedAsync(user);
    }

    private async Task<IActionResult> SaveAsync(string number)
    {
        var user = await userManager.GetUserAsync(User);
        if (user == null)
        {
            return NotFound();
        }

        await LoadAsync(user);
        if (!ModelState.IsValid)
        {
            return Page();
        }

        if (CurrentNumber == number)
        {
            StatusMessage = "Your phone number is unchanged.";
            return RedirectToPage();
        }

        var result = await userManager.SetPhoneNumberAsync(user, number);
        if (!result.Succeeded)
        {
            foreach (var error in result.Errors)
            {
                ModelState.AddModelError(string.Empty, error.Description);
            }

            return Page();
        }

        await signInManager.RefreshSignInAsync(user);
        StatusMessage = number == null ? "Your phone number was removed." : "Your phone number was saved.";
        return RedirectToPage();
    }
}
