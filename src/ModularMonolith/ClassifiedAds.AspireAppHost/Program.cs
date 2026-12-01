var builder = DistributedApplication.CreateBuilder(args);

var migrator = builder.AddProject<Projects.ClassifiedAds_Migrator>("ClassifiedAds-Migrator");
var background = builder.AddProject<Projects.ClassifiedAds_Background>("ClassifiedAds-Background").WaitForCompletion(migrator);
var webApi = builder.AddProject<Projects.ClassifiedAds_WebAPI>("ClassifiedAds-WebAPI").WaitForCompletion(migrator);

var identityServer = builder
    .AddExecutable("IdentityServer", "dotnet", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer", "run", "--launch-profile=https");

var identityServerMigrator = builder
    .AddExecutable("IdentityServer-Migrator", "dotnet", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator", "run");

identityServer.WaitForCompletion(identityServerMigrator).WaitForCompletion(migrator);
webApi.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
