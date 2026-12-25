using ClassifiedAds.Application;
using ClassifiedAds.Application.ConfigurationEntries.DTOs;
using ClassifiedAds.Application.Products.DTOs;
using ClassifiedAds.CrossCuttingConcerns.Csv;
using ClassifiedAds.CrossCuttingConcerns.Excel;
using ClassifiedAds.CrossCuttingConcerns.Pdf;
using ClassifiedAds.CrossCuttingConcerns.Tenants;
using ClassifiedAds.Domain;
using ClassifiedAds.Domain.Identity;
using ClassifiedAds.Infrastructure.AI;
using ClassifiedAds.Infrastructure.Caching;
using ClassifiedAds.Infrastructure.Csv;
using ClassifiedAds.Infrastructure.DateTimes;
using ClassifiedAds.Infrastructure.Excel.ClosedXML;
using ClassifiedAds.Infrastructure.HealthChecks;
using ClassifiedAds.Infrastructure.HostedServices;
using ClassifiedAds.Infrastructure.Html;
using ClassifiedAds.Infrastructure.Identity;
using ClassifiedAds.Infrastructure.Interceptors;
using ClassifiedAds.Infrastructure.Localization;
using ClassifiedAds.Infrastructure.Logging;
using ClassifiedAds.Infrastructure.Monitoring;
using ClassifiedAds.Infrastructure.Notification;
using ClassifiedAds.Infrastructure.Notification.MobilePush;
using ClassifiedAds.Infrastructure.Notification.WebPush;
using ClassifiedAds.Infrastructure.Pdf;
using ClassifiedAds.Infrastructure.Storages;
using ClassifiedAds.Infrastructure.Web.Authorization;
using ClassifiedAds.Infrastructure.Web.Endpoints;
using ClassifiedAds.Infrastructure.Web.ExceptionHandlers;
using ClassifiedAds.Persistence;
using ClassifiedAds.WebAPI;
using ClassifiedAds.WebAPI.ConfigurationOptions;
using ClassifiedAds.WebAPI.Configurations;
using ClassifiedAds.WebAPI.RateLimiterPolicies;
using ClassifiedAds.WebAPI.Tenants;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerUI;
using System;
using System.Collections.Generic;
using System.Reflection;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
var services = builder.Services;
var configuration = builder.Configuration;
services.AddNotificationMessages<AdsDbContext>();
services.AddMobilePushNotifications<AdsDbContext>(configuration.GetSection("Notification:MobilePush"));
services.AddWebPushNotifications<AdsDbContext>(configuration.GetSection("Notification:WebPush"));

var appSettings = new AppSettings();
configuration.Bind(appSettings);

builder.WebHost.UseClassifiedAdsLogger(configuration =>
{
    return appSettings.Logging;
});

services.Configure<AppSettings>(configuration);

services.AddMonitoringServices(appSettings.Monitoring);

services.AddExceptionHandler<GlobalExceptionHandler>();

services.AddEndpointsApiExplorer();
services.AddAuthorization();
services.AddScoped<IPermissionStore, PermissionStore>();

services.AddClassifiedAdsSignalR(appSettings);

services.AddCors(options =>
{
    options.AddPolicy("AllowedOrigins", builder => builder
        .WithOrigins(appSettings.CORS.AllowedOrigins)
        .AllowAnyMethod()
        .AllowAnyHeader());

    options.AddPolicy("SignalRHubs", builder => builder
        .WithOrigins(appSettings.CORS.AllowedOrigins)
        .AllowAnyHeader()
        .WithMethods("GET", "POST")
        .AllowCredentials());

    options.AddPolicy("AllowAnyOrigin", builder => builder
        .AllowAnyOrigin()
        .AllowAnyMethod()
        .AllowAnyHeader());

    options.AddPolicy("CustomPolicy", builder => builder
        .AllowAnyOrigin()
        .WithMethods("Get")
        .WithHeaders("Content-Type"));
});

services.AddDateTimeProvider();

services.AddScoped<ITenantResolver, TenantResolver>();
services.AddScoped<IConnectionStringResolver<AdsDbContextMultiTenant>, AdsDbContextMultiTenantConnectionStringResolver>();
services.AddScoped<IConnectionStringResolver<AdsReadOnlyDbContextMultiTenant>, AdsReadOnlyDbContextMultiTenantConnectionStringResolver>();

services.AddMultiTenantPersistence()
        .AddDomainServices()
        .AddApplicationServices((Type serviceType, Type implementationType, ServiceLifetime serviceLifetime) =>
        {
            services.AddInterceptors(serviceType, implementationType, serviceLifetime, appSettings.Interceptors);
        })
        .AddMessageHandlers()
        .ConfigureInterceptors()
        .AddIdentityCore();

services.AddScoped<EmbeddingService>();
services.AddScoped<ImageAnalysisService>();

services.AddDataProtection()
    .PersistKeysToDbContext<AdsDbContext>()
    .SetApplicationName("ClassifiedAds");

services.AddAuthentication(options =>
{
    options.DefaultScheme = appSettings.Authentication.Provider switch
    {
        "Jwt" => "Jwt",
        _ => JwtBearerDefaults.AuthenticationScheme
    };
})
.AddJwtBearer(options =>
{
    options.Authority = appSettings.Authentication.IdentityServer.Authority;
    options.Audience = appSettings.Authentication.IdentityServer.Audience;
    options.RequireHttpsMetadata = appSettings.Authentication.IdentityServer.RequireHttpsMetadata;
})
.AddJwtBearer("Jwt", options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = appSettings.Authentication.Jwt.IssuerUri,
        ValidAudience = appSettings.Authentication.Jwt.Audience,
        TokenDecryptionKey = new X509SecurityKey(appSettings.Authentication.Jwt.TokenDecryptionCertificate.FindCertificate()),
        IssuerSigningKey = new X509SecurityKey(appSettings.Authentication.Jwt.IssuerSigningCertificate.FindCertificate()),
    };
});

services.AddAuthorizationPolicies(Assembly.GetExecutingAssembly());

services.AddRateLimiter(options =>
{
    options.AddPolicy<string, DefaultRateLimiterPolicy>(RateLimiterPolicyNames.DefaultPolicy);
    options.AddPolicy<string, GetAuditLogsRateLimiterPolicy>(RateLimiterPolicyNames.GetAuditLogsPolicy);
});

services.AddSwaggerGen(setupAction =>
{
    setupAction.SwaggerDoc(
        $"ClassifiedAds",
        new OpenApiInfo()
        {
            Title = "ClassifiedAds API",
            Version = "1",
            Description = "ClassifiedAds API Specification.",
            Contact = new OpenApiContact
            {
                Email = "abc.xyz@gmail.com",
                Name = "Phong Nguyen",
                Url = new Uri("https://github.com/phongnguyend"),
            },
            License = new OpenApiLicense
            {
                Name = "MIT License",
                Url = new Uri("https://opensource.org/licenses/MIT"),
            },
        });

    setupAction.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme()
    {
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        Description = "Input your Bearer token to access this API",
    });

    setupAction.AddSecurityDefinition("Oidc", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.OAuth2,
        Flows = new OpenApiOAuthFlows
        {
            AuthorizationCode = new OpenApiOAuthFlow
            {
                TokenUrl = new Uri(appSettings.Authentication.IdentityServer.Authority + "/connect/token", UriKind.Absolute),
                AuthorizationUrl = new Uri(appSettings.Authentication.IdentityServer.Authority + "/connect/authorize", UriKind.Absolute),
                Scopes = new Dictionary<string, string>
                {
                            { "openid", "OpenId" },
                            { "profile", "Profile" },
                            { "ClassifiedAds.WebAPI", "ClassifiedAds WebAPI" },
                },
            },
            ClientCredentials = new OpenApiOAuthFlow
            {
                TokenUrl = new Uri(appSettings.Authentication.IdentityServer.Authority + "/connect/token", UriKind.Absolute),
                Scopes = new Dictionary<string, string>
                {
                            { "ClassifiedAds.WebAPI", "ClassifiedAds WebAPI" },
                },
            },
        },
    });

    setupAction.AddSecurityRequirement(doc => new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecuritySchemeReference("Oidc", doc), new List<string>()
        },
        {
            new OpenApiSecuritySchemeReference("Bearer", doc), new List<string>()
        },
    });
});

services.AddCaches(appSettings.Caching);

services.AddHealthChecks()
    .AddSqlServer(connectionString: appSettings.ConnectionStrings.ClassifiedAds,
        healthQuery: "SELECT 1;",
        name: "Sql Server",
        failureStatus: HealthStatus.Degraded)
    .AddHttp(appSettings.Authentication.IdentityServer.Authority,
        name: "Identity Server",
        failureStatus: HealthStatus.Degraded)
    .AddStorageManagerHealthCheck(appSettings.Storage);

services.Configure<HealthChecksBackgroundServiceOptions>(x => x.Interval = TimeSpan.FromMinutes(10));
services.AddHostedService<HealthChecksBackgroundService>();

services.AddSingleton<IHttpContextAccessor, HttpContextAccessor>();
services.AddScoped<ICurrentUser, CurrentWebUser>();

services.AddStorageManager(appSettings.Storage);
services.AddHtmlWriters();
services.AddHtmlToPdfClient(configuration.GetSection("HtmlToPdf"));
services.AddScoped<IPdfWriter<ExportProductsToPdf>, ExportProductsToPdfHandler>();
services.AddClassifiedAdsLocalization();

services.AddScoped<ICsvReader<ImportProductsFromCsv>, ImportProductsFromCsvHandler>();
services.AddScoped<ICsvWriter<ExportProductsToCsv>, ExportProductsToCsvHandler>();
services.AddScoped<IExcelReader<ImportConfigurationEntriesFromExcel>, ImportConfigurationEntriesFromExcelHandler>();
services.AddScoped<IExcelWriter<ExportConfigurationEntriesToExcel>, ExportConfigurationEntriesToExcelHandler>();

// Configure the HTTP request pipeline.
var app = builder.Build();

app.UseDebuggingMiddleware();

app.UseAccessTokenFromFormMiddleware();

app.UseLoggingStatusCodeMiddleware();

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}

app.UseExceptionHandler(options => { });

app.UseRouting();

app.UseCors(appSettings.CORS.AllowAnyOrigin ? "AllowAnyOrigin" : "AllowedOrigins");

app.UseSecurityHeaders(appSettings.SecurityHeaders);

app.UseSwagger();

app.UseSwaggerUI(setupAction =>
{
    setupAction.OAuthClientId("Swagger");
    setupAction.OAuthClientSecret("secret");
    setupAction.OAuthUsePkce();

    setupAction.SwaggerEndpoint(
        "/swagger/ClassifiedAds/swagger.json",
        "ClassifiedAds API");

    setupAction.RoutePrefix = string.Empty;

    setupAction.DefaultModelExpandDepth(2);
    setupAction.DefaultModelRendering(ModelRendering.Model);
    setupAction.DocExpansion(DocExpansion.None);
    setupAction.EnableDeepLinking();
    setupAction.DisplayOperationId();
});

app.UseAuthentication();
app.UseAuthorization();

app.UseRateLimiter();

app.UseHealthChecks("/healthz", new HealthCheckOptions
{
    Predicate = _ => true,
    ResponseWriter = HealthChecksResponseWriter.WriteReponse,
    ResultStatusCodes =
    {
        [HealthStatus.Healthy] = StatusCodes.Status200OK,
        [HealthStatus.Degraded] = StatusCodes.Status500InternalServerError,
        [HealthStatus.Unhealthy] = StatusCodes.Status503ServiceUnavailable,
    },
});

app.MapApplicationEndpoints();
app.MapClassifiedAdsHubs();

app.MapProcessInforEndpoint();
app.MapThreadPoolInforEndpoint();
app.MapGcInforEndpoint();

app.Run();