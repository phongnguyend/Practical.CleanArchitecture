var builder = DistributedApplication.CreateBuilder(args);

var migrator = builder.AddProject<Projects.ClassifiedAds_Migrator>("ClassifiedAds-Migrator");
var background = builder.AddProject<Projects.ClassifiedAds_Background>("ClassifiedAds-Background").WaitForCompletion(migrator);
var webApi = builder.AddProject<Projects.ClassifiedAds_WebAPI>("ClassifiedAds-WebAPI").WithHttpHealthCheck("/healthz").WaitForCompletion(migrator);
var webMvc = builder.AddProject<Projects.ClassifiedAds_WebMVC>("ClassifiedAds-WebMVC").WithHttpHealthCheck("/healthz");
var blazorServerSide = builder.AddExecutable("ClassifiedAds-BlazorServerSide", "dotnet", "../../UIs/blazor/ClassifiedAds.BlazorServerSide", "run", "--launch-profile=https").WithHttpHealthCheck("/healthz");
var blazorWebAssembly = builder.AddExecutable("ClassifiedAds-BlazorWebAssembly", "dotnet", "../../UIs/blazor/ClassifiedAds.BlazorWebAssembly", "run", "--launch-profile=https");

var identityServer = builder
    .AddExecutable("IdentityServer", "dotnet", "../../IdentityServers/OpenIddict/ClassifiedAds.IdentityServer", "run", "--launch-profile=https");

var identityServerMigrator = builder
    .AddExecutable("IdentityServer-Migrator", "dotnet", "../../IdentityServers/OpenIddict/ClassifiedAds.Migrator", "run");

identityServer.WaitForCompletion(identityServerMigrator).WaitForCompletion(migrator);
webApi.WaitForCompletion(identityServerMigrator);

var webhook = builder.AddExternalService("Webhook", "https://ddddotnet-webhook-server.azurewebsites.net").WithHttpHealthCheck("");

var markitdown = builder.AddExternalService("MarkItDown", "http://localhost:8000").WithHttpHealthCheck("health");

var htmlToPdf = builder.AddExternalService("HtmlToPdf", "http://localhost:8130/playwright/").WithHttpHealthCheck("/playwright/health");

builder.Build().Run();
