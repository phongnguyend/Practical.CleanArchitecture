namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public sealed class WebPushOptions
{
    public string Provider { get; set; } = "Fake";

    public VapidOptions Vapid { get; set; } = new();

    public bool UsedFake() => Provider == "Fake";

    public bool UsedVapid() => Provider == "Vapid";
}

public sealed class VapidOptions
{
    public string Subject { get; set; } = "";

    public string PublicKey { get; set; } = "";

    public string PrivateKey { get; set; } = "";
}
