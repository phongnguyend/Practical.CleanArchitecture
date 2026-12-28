using Microsoft.Extensions.Configuration;

var builder = DistributedApplication.CreateBuilder(args);

var auditLogApi = builder.AddDotnetProject("ClassifiedAds-Services-AuditLog-Api", "../Services.AuditLog/ClassifiedAds.Services.AuditLog.Api/ClassifiedAds.Services.AuditLog.Api.csproj");
var auditLogGrpc = builder.AddDotnetProject("ClassifiedAds-Services-AuditLog-Grpc", "../Services.AuditLog/ClassifiedAds.Services.AuditLog.Grpc/ClassifiedAds.Services.AuditLog.Grpc.csproj")
    .WithEndpoint("https", endpoint => endpoint.Port = null)
    .AsHttp2Service();

var configurationApi = builder.AddDotnetProject("ClassifiedAds-Services-Configuration-Api", "../Services.Configuration/ClassifiedAds.Services.Configuration.Api/ClassifiedAds.Services.Configuration.Api.csproj");

var identityApi = builder.AddDotnetProject("ClassifiedAds-Services-Identity-Api", "../Services.Identity/ClassifiedAds.Services.Identity.Api/ClassifiedAds.Services.Identity.Api.csproj");
var identityGrpc = builder.AddDotnetProject("ClassifiedAds-Services-Identity-Grpc", "../Services.Identity/ClassifiedAds.Services.Identity.Grpc/ClassifiedAds.Services.Identity.Grpc.csproj")
    .WithEndpoint("https", endpoint => endpoint.Port = null)
    .AsHttp2Service();

var notificationApi = builder.AddDotnetProject("ClassifiedAds-Services-Notification-Api", "../Services.Notification/ClassifiedAds.Services.Notification.Api/ClassifiedAds.Services.Notification.Api.csproj");
var notificationGrpc = builder.AddDotnetProject("ClassifiedAds-Services-Notification-Grpc", "../Services.Notification/ClassifiedAds.Services.Notification.Grpc/ClassifiedAds.Services.Notification.Grpc.csproj")
    .WithEndpoint("https", endpoint => endpoint.Port = null)
    .AsHttp2Service();
var notificationBackground = builder.AddDotnetProject("ClassifiedAds-Services-Notification-Background", "../Services.Notification/ClassifiedAds.Services.Notification.Background/ClassifiedAds.Services.Notification.Background.csproj");

var storageApi = builder.AddDotnetProject("ClassifiedAds-Services-Storage-Api", "../Services.Storage/ClassifiedAds.Services.Storage.Api/ClassifiedAds.Services.Storage.Api.csproj");

var productApi = builder.AddDotnetProject("ClassifiedAds-Services-Product-Api", "../Services.Product/ClassifiedAds.Services.Product.Api/ClassifiedAds.Services.Product.Api.csproj");

var apiGateway = builder.AddDotnetProject("ClassifiedAds-Gateways-WebAPI", "../Gateways.WebAPI/ClassifiedAds.Gateways.WebAPI/ClassifiedAds.Gateways.WebAPI.csproj");

// Resolve gRPC addresses from Aspire instead of the standalone launch-profile ports.
foreach (var service in new[]
{
    auditLogApi, auditLogGrpc, configurationApi, identityApi, identityGrpc,
    notificationApi, notificationGrpc, notificationBackground, storageApi, productApi,
})
{
    service.WithEnvironment("Services__AuditLog__Grpc", auditLogGrpc.GetEndpoint("https"))
        .WithEnvironment("Services__Identity__Grpc", identityGrpc.GetEndpoint("https"))
        .WithEnvironment("Services__Notification__Grpc", notificationGrpc.GetEndpoint("https"));
}

var apiSettings = new ConfigurationBuilder()
    .SetBasePath(Path.Combine(builder.AppHostDirectory, "../Services.Identity/ClassifiedAds.Services.Identity.Api"))
    .AddJsonFile("appsettings.json")
    .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true)
    .AddEnvironmentVariables()
    .Build();
var userDatabase = apiSettings.GetConnectionString("ClassifiedAds")
    ?? throw new InvalidOperationException("The Identity API requires a ClassifiedAds database connection.");

var identityServer = builder
    .AddDotnetProject("IdentityServer", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/ClassifiedAds.IdentityServer.csproj", options => options.LaunchProfileName = "https")
    .WithEnvironment("ConnectionStrings__ClassifiedAds", userDatabase)
    .WithEndpoint("https", endpoint => endpoint.IsProxied = false);

var identityServerMigrator = builder
    .AddDotnetProject("IdentityServer-Migrator", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");

identityServer.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
