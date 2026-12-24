using ClassifiedAds.Services.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace ClassifiedAds.Services.Identity.DbConfigurations;

public class UserRoleConfiguration : IEntityTypeConfiguration<UserRole>
{
    public void Configure(EntityTypeBuilder<UserRole> builder)
    {
        builder.ToTable("UserRoles");
        builder.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");

        builder.HasData(new UserRole
        {
            Id = Guid.Parse("f3f7b993-03c4-49fe-ba50-047e280dd170"),
            RoleId = Role.GlobalAdministratorId,
            UserId = User.GlobalAdministratorId,
        });
    }
}
