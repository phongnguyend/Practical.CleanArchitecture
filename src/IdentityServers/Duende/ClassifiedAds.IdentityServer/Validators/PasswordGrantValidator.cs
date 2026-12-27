using ClassifiedAds.Domain.Entities;
using Duende.IdentityServer.AspNetIdentity;
using Duende.IdentityServer.Models;
using Duende.IdentityServer.Validation;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.IdentityServer.Validators;

public sealed class PasswordGrantValidator : ResourceOwnerPasswordValidator<User>
{
    private readonly UserManager<User> _users;

    public PasswordGrantValidator(
        UserManager<User> users,
        SignInManager<User> signIn,
        ILogger<ResourceOwnerPasswordValidator<User>> logger)
        : base(users, signIn, logger)
    {
        _users = users;
    }

    public override async Task ValidateAsync(ResourceOwnerPasswordValidationContext context, CancellationToken ct)
    {
        await base.ValidateAsync(context, ct);
        if (!context.Result.IsError)
        {
            var user = await _users.FindByNameAsync(context.UserName);
            if (user == null || await _users.GetTwoFactorEnabledAsync(user))
            {
                context.Result = new GrantValidationResult(TokenRequestErrors.InvalidGrant);
            }
        }
    }
}
