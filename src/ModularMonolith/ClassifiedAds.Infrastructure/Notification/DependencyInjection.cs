using ClassifiedAds.Infrastructure.Notification.Email;
using ClassifiedAds.Infrastructure.Notification.Sms;
using Microsoft.Extensions.DependencyInjection;

namespace ClassifiedAds.Infrastructure.Notification;

public static class DependencyInjection
{
    public static IServiceCollection AddNotificationServices(this IServiceCollection services, NotificationOptions options)
    {
        services.AddEmailNotification(options.Email);

        services.AddSmsNotification(options.Sms);

        return services;
    }
}
