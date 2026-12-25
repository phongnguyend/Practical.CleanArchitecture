using ClassifiedAds.Domain.Entities;
using System;
using System.Collections.Generic;

namespace ClassifiedAds.Modules.Identity.Entities;

public class User : Entity<Guid>, IAggregateRoot
{
    public static readonly Guid GlobalAdministratorId = Guid.Parse("12837D3D-793F-EA11-BECB-5CEA1D05F660");

    public string UserName { get; set; }

    public string NormalizedUserName { get; set; }

    public string Email { get; set; }

    public string NormalizedEmail { get; set; }

    public bool EmailConfirmed { get; set; }

    public string PasswordHash { get; set; }

    public string PhoneNumber { get; set; }

    public bool PhoneNumberConfirmed { get; set; }

    public bool TwoFactorEnabled { get; set; }

    public string ConcurrencyStamp { get; set; }

    public string SecurityStamp { get; set; }

    public bool LockoutEnabled { get; set; }

    public DateTimeOffset? LockoutEnd { get; set; }

    public int AccessFailedCount { get; set; }

    public string Auth0UserId { get; set; }

    public string AzureAdB2CUserId { get; set; }

    public IList<UserToken> Tokens { get; set; }

    public IList<UserClaim> Claims { get; set; }

    public IList<UserRole> UserRoles { get; set; }

    public IList<UserLogin> UserLogins { get; set; }

    public IList<PasswordHistory> PasswordHistories { get; set; }
}
