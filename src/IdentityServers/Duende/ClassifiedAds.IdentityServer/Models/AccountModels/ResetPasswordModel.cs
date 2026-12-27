using System.ComponentModel.DataAnnotations;

namespace ClassifiedAds.IdentityServer.Models.AccountModels;

public class ResetPasswordModel
{
    [Required]
    public string Token { get; set; }

    [Required]
    public string Email { get; set; }

    [Required]
    [DataType(DataType.Password)]
    public string Password { get; set; }

    [Compare("Password")]
    [Required]
    [DataType(DataType.Password)]
    public string ConfirmPassword { get; set; }
}