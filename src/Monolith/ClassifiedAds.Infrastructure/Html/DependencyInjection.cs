using ClassifiedAds.Application.Products.DTOs;
using ClassifiedAds.CrossCuttingConcerns.Html;
using Microsoft.Extensions.DependencyInjection;
using RazorLight;
using System;

namespace ClassifiedAds.Infrastructure.Html;

public static class DependencyInjection
{
    public static IServiceCollection AddHtmlWriters(this IServiceCollection services)
    {
        var engine = new RazorLightEngineBuilder()
               .UseFileSystemProject(Environment.CurrentDirectory)
               .UseMemoryCachingProvider()
               .Build();

        services.AddSingleton<IRazorLightEngine>(engine);
        services.AddSingleton<IHtmlWriter<ExportProductsToHtml>, ExportProductsToHtmlHandler>();

        return services;
    }
}
