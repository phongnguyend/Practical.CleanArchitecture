using ClassifiedAds.CrossCuttingConcerns.DateTimes;
using Microsoft.Extensions.DependencyInjection;

namespace ClassifiedAds.Infrastructure.DateTimes;

public static class DependencyInjection
{
    public static IServiceCollection AddDateTimeProvider(this IServiceCollection services)
    {
        _ = services.AddSingleton<IDateTimeProvider, DateTimeProvider>();
        return services;
    }
}
