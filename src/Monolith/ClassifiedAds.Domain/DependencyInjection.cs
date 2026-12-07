using ClassifiedAds.Domain.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ClassifiedAds.Domain;

public static class DependencyInjection
{
    public static IServiceCollection AddDomainServices(this IServiceCollection services)
    {
        services.AddScoped<ProductService, ProductService>();
        return services;
    }
}
