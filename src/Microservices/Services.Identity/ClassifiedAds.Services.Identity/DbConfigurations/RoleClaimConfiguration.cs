using ClassifiedAds.CrossCuttingConcerns.Authorization;
using ClassifiedAds.Services.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

namespace ClassifiedAds.Services.Identity.DbConfigurations;

public class RoleClaimConfiguration : IEntityTypeConfiguration<RoleClaim>
{
    public void Configure(EntityTypeBuilder<RoleClaim> builder)
    {
        builder.ToTable("RoleClaims");
        builder.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");

        // Preserve the original seed IDs independently of authorization policy names.
        const string seedNamespace = "GlobalAdministrator:Permission";
        builder.HasData(Permissions.Keys.Order().Select(key => new
        {
            Id = new Guid(SHA256.HashData(Encoding.UTF8.GetBytes($"{seedNamespace}:{key}")).AsSpan(0, 16)),
            RoleId = Role.GlobalAdministratorId,
            Type = Permissions.ClaimType,
            Value = key,
            CreatedDateTime = DateTimeOffset.MinValue,
        }));
    }
}
