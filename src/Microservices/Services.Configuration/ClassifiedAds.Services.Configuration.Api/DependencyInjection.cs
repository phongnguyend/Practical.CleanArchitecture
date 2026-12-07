using ClassifiedAds.Application;
using ClassifiedAds.CrossCuttingConcerns.Excel;
using ClassifiedAds.Domain.Repositories;
using ClassifiedAds.Infrastructure.Caching;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Configuration.ConfigurationOptions;
using ClassifiedAds.Services.Configuration.Endpoints;
using ClassifiedAds.Services.Configuration.Entities;
using ClassifiedAds.Services.Configuration.Excel;
using ClassifiedAds.Services.Configuration.Excel.ClosedXML;
using ClassifiedAds.Services.Configuration.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Reflection;

namespace ClassifiedAds.Services.Configuration.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddConfigurationModule(this IServiceCollection services, AppSettings appSettings)
    {
        services.AddCaches(appSettings.Caching);

        services.AddDbContext<ConfigurationDbContext>(options => options.UseSqlServer(appSettings.ConnectionStrings.ClassifiedAds, sql =>
        {
            if (!string.IsNullOrEmpty(appSettings.ConnectionStrings.MigrationsAssembly))
            {
                sql.MigrationsAssembly(appSettings.ConnectionStrings.MigrationsAssembly);
            }

            if (appSettings.ConnectionStrings.CommandTimeout.HasValue)
            {
                sql.CommandTimeout(appSettings.ConnectionStrings.CommandTimeout);
            }
        }))
            .AddScoped<IRepository<ConfigurationGroup, Guid>, Repository<ConfigurationGroup, Guid>>()
            .AddScoped<IRepository<ConfigurationEntry, Guid>, Repository<ConfigurationEntry, Guid>>();

        services.AddMessageHandlers(Assembly.GetExecutingAssembly());

        services.AddAuthorizationPolicies(Assembly.GetExecutingAssembly());

        services.AddScoped<IExcelReader<ImportConfigurationEntriesFromExcel>, ImportConfigurationEntriesFromExcelHandler>();
        services.AddScoped<IExcelWriter<ExportConfigurationEntriesToExcel>, ExportConfigurationEntriesToExcelHandler>();

        return services;
    }

    public static void MigrateConfigurationDb(this IApplicationBuilder app)
    {
        using (var serviceScope = app.ApplicationServices.CreateScope())
        {
            serviceScope.ServiceProvider.GetRequiredService<ConfigurationDbContext>().Database.Migrate();
        }
    }

    public static void MapApplicationEndpoints(this WebApplication app)
    {
        ConfigurationEntriesEndpoints.Map(app);
    }
}
