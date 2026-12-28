using ClassifiedAds.Domain.Entities;
using System;

namespace ClassifiedAds.Services.Identity.Entities;

public class UserDevice : Entity<Guid>
{
    public Guid UserId { get; set; }

    public Guid DeviceIdentifier { get; set; }

    public string DeviceName { get; set; }

    public string DeviceType { get; set; }

    public string OperatingSystem { get; set; }

    public string Browser { get; set; }

    public string ApplicationName { get; set; }

    public string LastIpAddress { get; set; }

    public DateTimeOffset LastSeenAt { get; set; }

    public DateTimeOffset? RevokedAt { get; set; }

    public User User { get; set; }
}
