using Microsoft.Extensions.DependencyInjection;
using RazorLight;
using System;

namespace ClassifiedAds.Infrastructure.Html;

public static class DependencyInjection
{
    public static IServiceCollection AddHtmlRazorLightEngine(this IServiceCollection services)
    {
        var engine = new RazorLightEngineBuilder()
               .UseFileSystemProject(Environment.CurrentDirectory)
               .UseMemoryCachingProvider()
               .Build();

        services.AddSingleton<IRazorLightEngine>(engine);

        return services;
    }
}
