using System;

namespace ClassifiedAds.Domain.Entities;

public sealed class WebPushSubscription
{
    public Guid Id { get; set; }

    public string UserId { get; set; } = "";

    public string P256dh { get; set; } = "";

    public string Auth { get; set; } = "";

    public string Endpoint { get; set; } = "";

    public string EndpointHash { get; set; } = "";

    public DateTime UpdatedAt { get; set; }
}

public sealed class WebPushMessage
{
    public Guid Id { get; set; }

    public string UserId { get; set; } = "";

    public string Title { get; set; } = "";

    public string Body { get; set; } = "";

    public string Section { get; set; } = "notifications";

    public DateTime CreatedAt { get; set; }

    public DateTime? ReadAt { get; set; }
}

public sealed class WebPushDelivery
{
    public Guid Id { get; set; }

    public Guid MessageId { get; set; }

    public WebPushMessage Message { get; set; }

    public Guid SubscriptionId { get; set; }

    public string UserId { get; set; } = "";

    public int Attempts { get; set; }

    public DateTime NextAttemptAt { get; set; }

    public DateTime? CompletedAt { get; set; }

    public string? LastError { get; set; }
}
