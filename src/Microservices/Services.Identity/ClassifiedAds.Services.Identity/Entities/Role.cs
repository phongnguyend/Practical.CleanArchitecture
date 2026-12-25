using ClassifiedAds.Domain.Entities;
using System;
using System.Collections.Generic;

namespace ClassifiedAds.Services.Identity.Entities;

public class Role : Entity<Guid>, IAggregateRoot
{
    public static readonly Guid GlobalAdministratorId = Guid.Parse("b73a22ac-7b8b-46a6-93f2-fdccc12b0a96");

    public virtual string Name { get; set; }

    public virtual string NormalizedName { get; set; }

    public virtual string ConcurrencyStamp { get; set; }

    public IList<RoleClaim> Claims { get; set; }

    public IList<UserRole> UserRoles { get; set; }
}
