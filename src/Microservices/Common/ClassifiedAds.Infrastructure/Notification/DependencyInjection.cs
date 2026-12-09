using ClassifiedAds.Infrastructure.Notification.Email;
using ClassifiedAds.Infrastructure.Notification.Sms;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ClassifiedAds.Infrastructure.Notification;

public static class DependencyInjection
{
    public static IServiceCollection AddNotificationMessages<TContext>(this IServiceCollection services)
        where TContext : DbContext
    {
        services.AddScoped(provider => new NotificationStore(provider.GetRequiredService<TContext>()));
        return services;
    }

    public static IServiceCollection AddNotificationServices(this IServiceCollection services, NotificationOptions options)
    {
        services.AddEmailNotification(options.Email);

        services.AddSmsNotification(options.Sms);

        return services;
    }
}
