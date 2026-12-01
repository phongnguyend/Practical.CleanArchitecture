using ClassifiedAds.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClassifiedAds.Services.Notification.DbConfigurations;

public sealed class WebPushNotificationConfiguration : IEntityTypeConfiguration<WebPushSubscription>, IEntityTypeConfiguration<WebPushMessage>, IEntityTypeConfiguration<WebPushDelivery>
{
    public void Configure(EntityTypeBuilder<WebPushSubscription> devices)
    {
        devices.ToTable("WebPushSubscriptions");
        devices.HasKey(x => x.Id);
        devices.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        devices.Property(x => x.UserId).HasMaxLength(200);
        devices.Property(x => x.P256dh).HasMaxLength(128);
        devices.Property(x => x.Auth).HasMaxLength(64);
        devices.Property(x => x.Endpoint).HasMaxLength(2048);
        devices.Property(x => x.EndpointHash).HasMaxLength(64);
        devices.HasIndex(x => x.EndpointHash).IsUnique();
        devices.HasIndex(x => x.UserId);
    }

    public void Configure(EntityTypeBuilder<WebPushMessage> messages)
    {
        messages.ToTable("WebPushMessages");
        messages.HasKey(x => x.Id);
        messages.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        messages.Property(x => x.UserId).HasMaxLength(200);
        messages.Property(x => x.Title).HasMaxLength(100);
        messages.Property(x => x.Body).HasMaxLength(500);
        messages.Property(x => x.Section).HasMaxLength(40);
        messages.HasIndex(x => new { x.UserId, x.CreatedAt });
    }

    public void Configure(EntityTypeBuilder<WebPushDelivery> deliveries)
    {
        deliveries.ToTable("WebPushDeliveries");
        deliveries.HasKey(x => x.Id);
        deliveries.Property(x => x.Id).HasDefaultValueSql("newsequentialid()");
        deliveries.HasOne(x => x.Message).WithMany().HasForeignKey(x => x.MessageId).OnDelete(DeleteBehavior.Cascade);
        deliveries.Property(x => x.UserId).HasMaxLength(200);
        deliveries.Property(x => x.LastError).HasMaxLength(100);
        deliveries.HasIndex(x => new { x.CompletedAt, x.NextAttemptAt });
        deliveries.HasIndex(x => new { x.MessageId, x.SubscriptionId }).IsUnique();
    }
}
