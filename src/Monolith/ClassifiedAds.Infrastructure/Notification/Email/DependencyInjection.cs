using ClassifiedAds.Domain.Notification;
using ClassifiedAds.Infrastructure.Notification.Email.SendGrid;
using ClassifiedAds.Infrastructure.Notification.Email.SmtpClient;
using Microsoft.Extensions.DependencyInjection;

namespace ClassifiedAds.Infrastructure.Notification.Email;

public static class DependencyInjection
{
    public static IServiceCollection AddSmtpClientEmailNotification(this IServiceCollection services, SmtpClientOptions options)
    {
        services.AddSingleton<IEmailNotification>(new SmtpClientEmailNotification(options));
        return services;
    }

    public static IServiceCollection AddFakeEmailNotification(this IServiceCollection services)
    {
        services.AddSingleton<IEmailNotification>(new FakeEmailNotification());
        return services;
    }

    public static IServiceCollection AddSendGridEmailNotification(this IServiceCollection services, SendGridOptions options)
    {
        services.AddSingleton<IEmailNotification>(new SendGridEmailNotification(options));
        return services;
    }

    public static IServiceCollection AddEmailNotification(this IServiceCollection services, EmailOptions options)
    {
        if (options.UsedFake())
        {
            services.AddFakeEmailNotification();
        }
        else if (options.UsedSmtpClient())
        {
            services.AddSmtpClientEmailNotification(options.SmtpClient);
        }
        else if (options.UsedSendGrid())
        {
            services.AddSendGridEmailNotification(options.SendGrid);
        }

        return services;
    }
}
