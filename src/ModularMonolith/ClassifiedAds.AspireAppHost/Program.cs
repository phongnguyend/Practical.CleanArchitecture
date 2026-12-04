var builder = DistributedApplication.CreateBuilder(args);

var migrator = builder.AddDotnetProject("ClassifiedAds-Migrator", "../ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");
var background = builder.AddDotnetProject("ClassifiedAds-Background", "../ClassifiedAds.Background/ClassifiedAds.Background.csproj").WaitForCompletion(migrator);
var webApi = builder.AddDotnetProject("ClassifiedAds-WebAPI", "../ClassifiedAds.WebAPI/ClassifiedAds.WebAPI.csproj").WaitForCompletion(migrator);

var identityServer = builder
    .AddDotnetProject("IdentityServer", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer/ClassifiedAds.IdentityServer.csproj", options => options.LaunchProfileName = "https")
    .WithEndpoint("https", endpoint => endpoint.IsProxied = false);

var identityServerMigrator = builder
    .AddDotnetProject("IdentityServer-Migrator", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator/ClassifiedAds.Migrator.csproj");

identityServer.WaitForCompletion(identityServerMigrator).WaitForCompletion(migrator);
webApi.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
