using ClassifiedAds.Infrastructure.Monitoring.OpenTelemetry;

namespace ClassifiedAds.Infrastructure.Monitoring;

public class MonitoringOptions
{
    public OpenTelemetryOptions OpenTelemetry { get; set; }
}
