using ClassifiedAds.CrossCuttingConcerns.ExtensionMethods;
using ClassifiedAds.CrossCuttingConcerns.Tenants;
using ClassifiedAds.Domain.Repositories;
using ClassifiedAds.Persistence.Repositories;
using Duende.IdentityServer;
using Duende.IdentityServer.EntityFramework.DbContexts;
using Duende.IdentityServer.EntityFramework.Mappers;
using Duende.IdentityServer.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using System;
using System.Collections.Generic;
using System.Linq;

namespace ClassifiedAds.Persistence;

public static class DependencyInjection
{
    public static IServiceCollection AddPersistence(this IServiceCollection services, string connectionString, string migrationsAssembly = "")
    {
        services.AddDbContext<AdsDbContext>(options => options.UseSqlServer(connectionString, sql =>
                {
                    if (!string.IsNullOrEmpty(migrationsAssembly))
                    {
                        sql.MigrationsAssembly(migrationsAssembly);
                    }
                }))
                .AddDbContextFactory<AdsDbContext>((Action<DbContextOptionsBuilder>)null, ServiceLifetime.Scoped)
                .AddRepositories();

        return services;
    }

    public static IServiceCollection AddMultiTenantPersistence(this IServiceCollection services, Type connectionStringResolverType, Type tenantResolverType)
    {
        services.AddScoped(typeof(IConnectionStringResolver<AdsDbContextMultiTenant>), connectionStringResolverType);
        services.AddScoped(typeof(ITenantResolver), tenantResolverType);

        services.AddDbContext<AdsDbContextMultiTenant>(options => { })
                .AddScoped(typeof(AdsDbContext), services =>
                {
                    return services.GetRequiredService<AdsDbContextMultiTenant>();
                })
                .AddRepositories();

        return services;
    }

    private static IServiceCollection AddRepositories(this IServiceCollection services)
    {
        services.AddScoped(typeof(IRepository<,>), typeof(Repository<,>))
                .AddScoped<IAuditLogEntryRepository, AuditLogEntryRepository>()
                .AddScoped<IUserRepository, UserRepository>()
                .AddScoped<IRoleRepository, RoleRepository>();

        services.AddScoped(typeof(IUnitOfWork), services =>
        {
            return services.GetRequiredService<AdsDbContext>();
        });

        return services;
    }

    public static IIdentityServerBuilder AddIdServerPersistence(this IIdentityServerBuilder services, string connectionString, string migrationsAssembly = "")
    {
        services.AddConfigurationStore(options =>
        {
            options.ConfigureDbContext = builder =>
                builder.UseSqlServer(connectionString,
                    sql =>
                    {
                        if (!string.IsNullOrEmpty(migrationsAssembly))
                        {
                            sql.MigrationsAssembly(migrationsAssembly);
                        }
                    });
            options.DefaultSchema = "idsv";
        })
            .AddOperationalStore(options =>
            {
                options.ConfigureDbContext = builder =>
                    builder.UseSqlServer(connectionString,
                        sql =>
                        {
                            if (!string.IsNullOrEmpty(migrationsAssembly))
                            {
                                sql.MigrationsAssembly(migrationsAssembly);
                            }
                        });
                options.DefaultSchema = "idsv";

                // this enables automatic token cleanup. this is optional.
                options.EnableTokenCleanup = true;
                options.TokenCleanupInterval = 30; // interval in seconds
            });
        return services;
    }

    public static void MigrateIdServerDb(this IHost app)
    {
        using var serviceScope = app.Services.CreateScope();
        serviceScope.ServiceProvider.GetRequiredService<PersistedGrantDbContext>().Database.Migrate();

        var context = serviceScope.ServiceProvider.GetRequiredService<ConfigurationDbContext>();
        context.Database.Migrate();

        var clients = new List<Client>();

        if (!context.Clients.Any(x => x.ClientId == "Swagger"))
        {
            clients.Add(new Client
            {
                ClientId = "Swagger",
                ClientName = "Swagger",
                AllowedGrantTypes = GrantTypes.Code.Combines(GrantTypes.ClientCredentials),
                RequirePkce = true,
                RedirectUris =
                    {
                        "https://localhost:44312/oauth2-redirect.html",
                        "http://host.docker.internal:9002/oauth2-redirect.html",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                RequireConsent = false,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ReverseProxy.Yarp"))
        {
            clients.Add(new Client
            {
                ClientId = "ReverseProxy.Yarp",
                ClientName = "ReverseProxy Yarp",
                AllowedGrantTypes = GrantTypes.Code.Combines(GrantTypes.ResourceOwnerPassword),
                RequirePkce = true,
                RedirectUris =
                    {
                        "https://localhost:44348/signin-oidc"
                    },
                PostLogoutRedirectUris =
                    {
                        "https://localhost:44348/signout-callback-oidc"
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.WebMVC"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.WebMVC",
                ClientName = "ClassifiedAds Web MVC",
                AllowedGrantTypes = GrantTypes.Code.Combines(GrantTypes.ResourceOwnerPassword),
                RequirePkce = true,
                RedirectUris =
                    {
                        "https://localhost:44364/signin-oidc",
                        "http://host.docker.internal:9003/signin-oidc",
                    },
                PostLogoutRedirectUris =
                    {
                        "https://localhost:44364/signout-callback-oidc",
                        "http://host.docker.internal:9003/signout-callback-oidc",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.BlazorServerSide"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.BlazorServerSide",
                ClientName = "ClassifiedAds BlazorServerSide",
                AllowedGrantTypes = GrantTypes.Code.Combines(GrantTypes.ResourceOwnerPassword),
                RequirePkce = true,
                RedirectUris =
                    {
                        "https://localhost:44331/signin-oidc",
                        "http://host.docker.internal:9008/signin-oidc",
                    },
                PostLogoutRedirectUris =
                    {
                        "https://localhost:44331/signout-callback-oidc",
                        "http://host.docker.internal:9008/signout-callback-oidc",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.BlazorWebAssembly"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.BlazorWebAssembly",
                ClientName = "ClassifiedAds BlazorWebAssembly",
                AllowedGrantTypes = GrantTypes.Code,
                RequireClientSecret = false,
                RequirePkce = true,
                RedirectUris =
                    {
                        "https://localhost:44348/authentication/login-callback",
                    },
                PostLogoutRedirectUris =
                    {
                        "https://localhost:44348/authentication/logout-callback",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.Angular"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.Angular",
                ClientName = "ClassifiedAds Angular",
                AllowedGrantTypes = GrantTypes.Code,
                RequireClientSecret = false,
                RequirePkce = true,
                AllowAccessTokensViaBrowser = true,
                RedirectUris =
                    {
                        "http://localhost:4200/oidc-login-redirect",
                    },
                PostLogoutRedirectUris =
                    {
                        "http://localhost:4200/?postLogout=true",
                    },
                AllowedCorsOrigins =
                    {
                        "http://localhost:4200",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.React"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.React",
                ClientName = "ClassifiedAds React",
                AllowedGrantTypes = GrantTypes.Code,
                RequireClientSecret = false,
                RequirePkce = true,
                AllowAccessTokensViaBrowser = true,
                RedirectUris =
                    {
                        "http://localhost:3000/oidc-login-redirect",
                    },
                PostLogoutRedirectUris =
                    {
                        "http://localhost:3000/?postLogout=true",
                    },
                AllowedCorsOrigins =
                    {
                        "http://localhost:3000",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        if (!context.Clients.Any(x => x.ClientId == "ClassifiedAds.Vue"))
        {
            clients.Add(new Client
            {
                ClientId = "ClassifiedAds.Vue",
                ClientName = "ClassifiedAds Vue",
                AllowedGrantTypes = GrantTypes.Code,
                RequireClientSecret = false,
                RequirePkce = true,
                AllowAccessTokensViaBrowser = true,
                RedirectUris =
                    {
                        "http://localhost:8080/oidc-login-redirect",
                    },
                PostLogoutRedirectUris =
                    {
                        "http://localhost:8080/?postLogout=true",
                    },
                AllowedCorsOrigins =
                    {
                        "http://localhost:8080",
                    },
                AllowedScopes =
                    {
                        IdentityServerConstants.StandardScopes.OpenId,
                        IdentityServerConstants.StandardScopes.Profile,
                        "ClassifiedAds.WebAPI",
                    },
                ClientSecrets =
                    {
                        new Secret("secret".Sha256()),
                    },
                AllowOfflineAccess = true,
                RequireConsent = true,
            });
        }

        foreach (var (name, scheme) in new[] { ("Flutter", "classifiedads.flutter"), ("Kotlin", "classifiedads.kotlin"), ("ReactNative", "classifiedads.rn"), ("MAUI", "classifiedads.maui"), ("Capacitor", "classifiedads.capacitor"), ("Swift", "classifiedads.swift") })
        {
            var clientId = $"ClassifiedAds.Mobile.{name}";
            if (!context.Clients.Any(x => x.ClientId == clientId))
            {
                clients.Add(new Client
                {
                    ClientId = clientId,
                    ClientName = $"ClassifiedAds {name} Mobile",
                    AllowedGrantTypes = GrantTypes.Code,
                    RequireClientSecret = false,
                    RequirePkce = true,
                    AllowOfflineAccess = true,
                    RedirectUris = { $"{scheme}:/oauthredirect" },
                    PostLogoutRedirectUris = { $"{scheme}:/logout" },
                    AllowedScopes = { "openid", "profile", "ClassifiedAds.WebAPI" },
                });
            }
        }

        if (clients.Any())
        {
            context.Clients.AddRange(clients.Select(x => x.ToEntity()));
            context.SaveChanges();
        }

        if (!context.IdentityResources.Any())
        {
            var identityResources = new List<IdentityResource>()
                {
                    new IdentityResources.OpenId(),
                    new IdentityResources.Profile(),
                };

            context.IdentityResources.AddRange(identityResources.Select(x => x.ToEntity()));

            context.SaveChanges();
        }

        if (!context.ApiScopes.Any())
        {
            var apiScopes = new List<ApiScope>()
                {
                    new ApiScope("ClassifiedAds.WebAPI", "ClassifiedAds Web API"),
                };

            context.ApiScopes.AddRange(apiScopes.Select(x => x.ToEntity()));
            context.SaveChanges();
        }

        if (!context.ApiResources.Any())
        {
            var apiResources = new List<ApiResource>
                {
                    new ApiResource("ClassifiedAds.WebAPI", "ClassifiedAds Web API", new[] { "role" })
                    {
                        Scopes = { "ClassifiedAds.WebAPI" },
                    },
                };

            context.ApiResources.AddRange(apiResources.Select(x => x.ToEntity()));

            context.SaveChanges();
        }
    }
}
