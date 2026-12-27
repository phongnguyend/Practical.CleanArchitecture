using System.ComponentModel.DataAnnotations;

namespace ClassifiedAds.IdentityServer.Models;

public class RegistrationInput
{
    public string Id { get; set; }

    [Required]
    public string Name { get; set; }

    public string DisplayName { get; set; }

    public string Resources { get; set; }

    public string RedirectUris { get; set; }

    public string PostLogoutRedirectUris { get; set; }

    public string Permissions { get; set; }
}
