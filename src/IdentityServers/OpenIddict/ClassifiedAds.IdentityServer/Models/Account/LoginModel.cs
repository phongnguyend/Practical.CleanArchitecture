using System.ComponentModel.DataAnnotations;

namespace ClassifiedAds.IdentityServer.Models.Account;

public class LoginModel
{
    public string ReturnUrl { get; set; }

    [Required]
    public string Username { get; set; }

    [Required]
    public string Password { get; set; }

    public bool RememberLogin { get; set; }
}
