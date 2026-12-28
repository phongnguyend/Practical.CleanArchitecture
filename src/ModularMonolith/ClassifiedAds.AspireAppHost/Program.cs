using Microsoft.Extensions.Configuration;

var builder = DistributedApplication.CreateBuilder(args);

var migrator = builder.AddDotnetProject("ClassifiedAds-Migrator", "../ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");
var background = builder.AddDotnetProject("ClassifiedAds-Background", "../ClassifiedAds.Background/ClassifiedAds.Background.csproj").WaitForCompletion(migrator);
var webApi = builder.AddDotnetProject("ClassifiedAds-WebAPI", "../ClassifiedAds.WebAPI/ClassifiedAds.WebAPI.csproj").WaitForCompletion(migrator);

var apiSettings = new ConfigurationBuilder()
    .SetBasePath(Path.Combine(builder.AppHostDirectory, "../ClassifiedAds.WebAPI"))
    .AddJsonFile("appsettings.json")
    .AddJsonFile($"appsettings.{builder.Environment.EnvironmentName}.json", optional: true)
    .AddEnvironmentVariables()
    .Build();
var userDatabase = apiSettings["Modules:Identity:ConnectionStrings:Default"]
    ?? throw new InvalidOperationException("The Identity module requires a database connection.");

var identityServer = builder
    .AddDotnetProject("IdentityServer", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/ClassifiedAds.IdentityServer.csproj", options => options.LaunchProfileName = "https")
    .WithEnvironment("ConnectionStrings__ClassifiedAds", userDatabase)
    .WithEndpoint("https", endpoint => endpoint.IsProxied = false);

var identityServerMigrator = builder
    .AddDotnetProject("IdentityServer-Migrator", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");

identityServer.WaitForCompletion(identityServerMigrator).WaitForCompletion(migrator);
webApi.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
