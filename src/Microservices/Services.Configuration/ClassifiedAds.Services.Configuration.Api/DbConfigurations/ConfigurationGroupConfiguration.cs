using ClassifiedAds.Services.Configuration.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClassifiedAds.Services.Configuration.DbConfigurations;

public class ConfigurationGroupConfiguration : IEntityTypeConfiguration<ConfigurationGroup>
{
    public void Configure(EntityTypeBuilder<ConfigurationGroup> builder)
    {
        builder.ToTable("ConfigurationGroups");
        builder.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        builder.Property(x => x.Name).IsRequired().HasMaxLength(200);
        builder.HasIndex(x => x.Name).IsUnique();
        builder.HasData(new ConfigurationGroup { Id = ConfigurationGroup.DefaultId, Name = "Default" });
    }
}
