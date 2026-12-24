using ClassifiedAds.Modules.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClassifiedAds.Modules.Identity.DbConfigurations;

public class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.ToTable("Roles");
        builder.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");

        builder.HasMany(x => x.Claims)
            .WithOne(x => x.Role)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.UserRoles)
            .WithOne(x => x.Role)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasData(new Role
        {
            Id = Role.GlobalAdministratorId,
            Name = "Global Administrator",
            NormalizedName = "GLOBAL ADMINISTRATOR",
        });
    }
}
