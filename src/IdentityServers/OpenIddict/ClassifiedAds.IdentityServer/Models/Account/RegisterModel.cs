using System.ComponentModel.DataAnnotations;

namespace ClassifiedAds.IdentityServer.Models.Account;

public class RegisterModel
{
    [Required]
    [EmailAddress]
    public string UserName { get; set; }

    [Required]
    [DataType(DataType.Password)]
    public string Password { get; set; }

    [Compare("Password")]
    [Required]
    [DataType(DataType.Password)]
    public string ConfirmPassword { get; set; }
}