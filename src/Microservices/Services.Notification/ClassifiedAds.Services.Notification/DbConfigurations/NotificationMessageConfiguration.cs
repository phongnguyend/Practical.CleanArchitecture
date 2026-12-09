using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClassifiedAds.Services.Notification.DbConfigurations;

public sealed class NotificationMessageConfiguration : IEntityTypeConfiguration<NotificationMessage>
{
    public void Configure(EntityTypeBuilder<NotificationMessage> messages)
    {
        messages.ToTable("NotificationMessages");
        messages.HasKey(x => x.Id);
        messages.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        messages.Property(x => x.UserId).HasMaxLength(200).IsRequired();
        messages.Property(x => x.Title).HasMaxLength(200).IsRequired();
        messages.Property(x => x.Body).HasMaxLength(10000).IsRequired();
        messages.Property(x => x.MessageType).HasMaxLength(100).IsRequired().HasDefaultValue("General");
        messages.Property(x => x.JsonPayload).IsRequired(false);
        messages.HasIndex(x => new { x.UserId, x.CreatedAt });
        messages.HasIndex(x => new { x.UserId, x.ReadAt });
    }
}
