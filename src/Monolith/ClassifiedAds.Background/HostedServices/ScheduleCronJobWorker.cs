using ClassifiedAds.CrossCuttingConcerns.Logging;
using ClassifiedAds.Infrastructure.HostedServices;
using Microsoft.Extensions.Logging;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Background.HostedServices;

public partial class ScheduleCronJobWorker : CronJobBackgroundService
{
    private readonly ILogger<ScheduleCronJobWorker> _logger;

    public ScheduleCronJobWorker(ILogger<ScheduleCronJobWorker> logger)
    {
        _logger = logger;
        Cron = "0 0/1 * 1/1 * ? *"; // every minute
    }

    protected override async Task DoWork(CancellationToken stoppingToken)
    {
        using var activity = ActivityExtensions.StartNew("ScheduleCronJobWorker");

        // TODO: Decide who should receive scheduled task updates before saving them to the inbox.
        LogTaskStarted();
        await Task.Delay(2000, stoppingToken);
        LogTaskFinished();
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Scheduled task started.")]
    private partial void LogTaskStarted();

    [LoggerMessage(Level = LogLevel.Information, Message = "Scheduled task finished.")]
    private partial void LogTaskFinished();
}
