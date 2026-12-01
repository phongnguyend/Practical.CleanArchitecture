using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using System.Net.Http;
using System;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public static class DependencyInjection
{
    public static IServiceCollection AddWebPushNotifications<TContext>(this IServiceCollection services, IConfiguration configuration)
        where TContext : DbContext
    {
        var options = configuration.Get<WebPushOptions>() ?? new WebPushOptions();
        if (!options.UsedFake() && !options.UsedVapid())
        {
            throw new InvalidOperationException("Unsupported Web Push provider.");
        }

        if (options.UsedVapid())
        {
            WebPushProtocol.Validate(options.Vapid);
        }

        services.Configure<WebPushOptions>(configuration);
        services.AddScoped(provider => new WebPushStore(provider.GetRequiredService<TContext>()));
        services.AddScoped<IWebPushNotificationService, WebPushNotificationService>();
        services.AddHttpClient<VapidWebPushSender>(client => client.Timeout = TimeSpan.FromSeconds(30))
            .RemoveAllLoggers()
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
        if (options.UsedFake())
        {
            services.AddScoped<IWebPushSender, FakeWebPushSender>();
        }
        else
        {
            services.AddScoped<IWebPushSender>(provider => provider.GetRequiredService<VapidWebPushSender>());
        }

        services.AddHostedService<WebPushDeliveryWorker>();
        return services;
    }
}
