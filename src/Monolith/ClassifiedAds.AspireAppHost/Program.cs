using Microsoft.Extensions.Configuration;

var builder = DistributedApplication.CreateBuilder(args);

var migrator = builder.AddDotnetProject("ClassifiedAds-Migrator", "../ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");
var background = builder.AddDotnetProject("ClassifiedAds-Background", "../ClassifiedAds.Background/ClassifiedAds.Background.csproj").WaitForCompletion(migrator);
var webApi = builder.AddDotnetProject("ClassifiedAds-WebAPI", "../ClassifiedAds.WebAPI/ClassifiedAds.WebAPI.csproj").WithHttpHealthCheck("/healthz").WaitForCompletion(migrator);
var webMvc = builder.AddDotnetProject("ClassifiedAds-WebMVC", "../ClassifiedAds.WebMVC/ClassifiedAds.WebMVC.csproj").WithHttpHealthCheck("/healthz");

var apiSettings = new ConfigurationBuilder()
    .SetBasePath(Path.Combine(builder.AppHostDirectory, "../ClassifiedAds.WebAPI"))
    .AddJsonFile("appsettings.json")
    .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true)
    .AddEnvironmentVariables()
    .Build();
var userDatabase = apiSettings.GetConnectionString("ClassifiedAds")
    ?? throw new InvalidOperationException("The Web API requires a ClassifiedAds database connection.");

var identityServer = builder
    .AddDotnetProject("IdentityServer", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/ClassifiedAds.IdentityServer.csproj", options => options.LaunchProfileName = "https")
    .WithEnvironment("ConnectionStrings__ClassifiedAds", userDatabase)
    .WithEndpoint("https", endpoint => endpoint.IsProxied = false);

var identityServerMigrator = builder
    .AddDotnetProject("IdentityServer-Migrator", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");

identityServer.WaitForCompletion(identityServerMigrator).WaitForCompletion(migrator);
webApi.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var markitdown = builder.AddExternalService("MarkItDown", "http://localhost:8000").WithHttpHealthCheck("health");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
