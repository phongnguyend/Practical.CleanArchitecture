using System;

namespace ClassifiedAds.Domain.Entities;

public sealed class NotificationMessage
{
    public Guid Id { get; set; }

    public string UserId { get; set; } = "";

    public string Title { get; set; } = "";

    public string Body { get; set; } = "";

    public string MessageType { get; set; } = "General";

    public string JsonPayload { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? ReadAt { get; set; }
}
