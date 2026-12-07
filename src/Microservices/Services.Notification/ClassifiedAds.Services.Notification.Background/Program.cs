using ClassifiedAds.Application;
using ClassifiedAds.BackgroundServer.Identity;
using ClassifiedAds.Infrastructure.DateTimes;
using ClassifiedAds.Infrastructure.Identity;
using ClassifiedAds.Infrastructure.Logging;
using ClassifiedAds.Infrastructure.Monitoring;
using ClassifiedAds.Services.Notification;
using ClassifiedAds.Services.Notification.Background.HostedServices;
using ClassifiedAds.Services.Notification.ConfigurationOptions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

CreateHostBuilder(args).Build().Run();

static IHostBuilder CreateHostBuilder(string[] args) =>
       Host.CreateDefaultBuilder(args)
       .UseWindowsService()
       .UseClassifiedAdsLogger(configuration =>
       {
           var appSettings = new AppSettings();
           configuration.Bind(appSettings);
           return appSettings.Logging;
       })
       .ConfigureServices((hostContext, services) =>
       {
           var serviceProvider = services.BuildServiceProvider();
           var configuration = serviceProvider.GetService<IConfiguration>();

           var appSettings = new AppSettings();
           configuration.Bind(appSettings);

           services.AddMonitoringServices(appSettings.Monitoring);

           services.AddDateTimeProvider();
           services.AddApplicationServices();
           services.AddNotificationModule(appSettings);

           services.AddScoped<ICurrentUser, CurrentUser>();
           services.AddHostedService<SendEmailWorker>();
           services.AddHostedService<SendSmsWorker>();
       });
