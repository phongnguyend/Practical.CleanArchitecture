using ClassifiedAds.Application;
using ClassifiedAds.CrossCuttingConcerns.Csv;
using ClassifiedAds.CrossCuttingConcerns.Html;
using ClassifiedAds.CrossCuttingConcerns.Pdf;
using ClassifiedAds.Domain.Infrastructure.Messaging;
using ClassifiedAds.Domain.Repositories;
using ClassifiedAds.Infrastructure.Caching;
using ClassifiedAds.Infrastructure.Identity;
using ClassifiedAds.Infrastructure.Messaging;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Services.Product.Api.Endpoints;
using ClassifiedAds.Services.Product.ConfigurationOptions;
using ClassifiedAds.Services.Product.Csv;
using ClassifiedAds.Services.Product.DTOs;
using ClassifiedAds.Services.Product.Entities;
using ClassifiedAds.Services.Product.HostedServices;
using ClassifiedAds.Services.Product.Html;
using ClassifiedAds.Services.Product.Pdf;
using ClassifiedAds.Services.Product.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Reflection;

namespace ClassifiedAds.Services.Product.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddProductModule(this IServiceCollection services, AppSettings appSettings)
    {
        services.AddCaches(appSettings.Caching);

        services.AddDbContext<ProductDbContext>(options => options.UseSqlServer(appSettings.ConnectionStrings.ClassifiedAds, sql =>
        {
            if (!string.IsNullOrEmpty(appSettings.ConnectionStrings.MigrationsAssembly))
            {
                sql.MigrationsAssembly(appSettings.ConnectionStrings.MigrationsAssembly);
            }

            if (appSettings.ConnectionStrings.CommandTimeout.HasValue)
            {
                sql.CommandTimeout(appSettings.ConnectionStrings.CommandTimeout);
            }
        }));

        services
            .AddScoped<IRepository<Entities.Product, Guid>, Repository<Entities.Product, Guid>>()
            .AddScoped(typeof(IProductRepository), typeof(ProductRepository))
            .AddScoped<IRepository<AuditLogEntry, Guid>, Repository<AuditLogEntry, Guid>>()
            .AddScoped<IRepository<OutboxMessage, Guid>, Repository<OutboxMessage, Guid>>();

        services.AddMessageHandlers(Assembly.GetExecutingAssembly());

        services.AddAuthorizationPolicies(Assembly.GetExecutingAssembly());

        services.AddSingleton<IHttpContextAccessor, HttpContextAccessor>();
        services.AddScoped<ICurrentUser, CurrentWebUser>();

        services.AddScoped<ICsvReader<ImportProductsFromCsv>, ImportProductsFromCsvHandler>();
        services.AddScoped<ICsvWriter<ExportProductsToCsv>, ExportProductsToCsvHandler>();

        services.AddScoped<IHtmlWriter<ExportProductsToHtml>, ExportProductsToHtmlHandler>();

        services.AddScoped<IPdfWriter<ExportProductsToPdf>, ExportProductsToPdfHandler>();

        services.AddTransient<IMessageBus, MessageBus>()
                .AddMessageBusSender<AuditLogCreatedEvent>(appSettings.Messaging);

        return services;
    }

    public static void MigrateProductDb(this IApplicationBuilder app)
    {
        using (var serviceScope = app.ApplicationServices.CreateScope())
        {
            serviceScope.ServiceProvider.GetRequiredService<ProductDbContext>().Database.Migrate();
        }
    }

    public static IServiceCollection AddHostedServicesProductModule(this IServiceCollection services)
    {
        services.AddMessageBusConsumers(Assembly.GetExecutingAssembly());
        services.AddOutboxMessagePublishers(Assembly.GetExecutingAssembly());

        services.AddHostedService<PublishEventWorker>();

        return services;
    }

    public static void MapApplicationEndpoints(this WebApplication app)
    {
        CreateProductRequestHandler.Map(app);
        DeleteProductRequest.Map(app);
        ExportProductsAsCsvRequest.Map(app);
        ExportProductsAsPdfRequest.Map(app);
        GetProductAuditLogsRequest.Map(app);
        GetProductRequest.Map(app);
        GetProductsRequest.Map(app);
        ImportCsvRequestHandler.Map(app);
        UpdateProductRequestHandler.Map(app);
    }
}
