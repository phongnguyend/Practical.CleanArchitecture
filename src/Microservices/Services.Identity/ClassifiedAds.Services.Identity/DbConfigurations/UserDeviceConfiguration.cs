using ClassifiedAds.Services.Identity.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClassifiedAds.Services.Identity.DbConfigurations;

public class UserDeviceConfiguration : IEntityTypeConfiguration<UserDevice>
{
    public void Configure(EntityTypeBuilder<UserDevice> builder)
    {
        builder.ToTable("UserDevices");
        builder.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        builder.HasIndex(x => new { x.UserId, x.DeviceIdentifier }).IsUnique();
        builder.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.Property(x => x.DeviceName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DeviceType).HasMaxLength(32).IsRequired();
        builder.Property(x => x.OperatingSystem).HasMaxLength(100);
        builder.Property(x => x.Browser).HasMaxLength(100);
        builder.Property(x => x.ApplicationName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.LastIpAddress).HasMaxLength(64);
    }
}
