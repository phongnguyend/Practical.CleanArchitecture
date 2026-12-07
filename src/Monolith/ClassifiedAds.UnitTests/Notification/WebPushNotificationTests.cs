using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Infrastructure.Notification;
using ClassifiedAds.Infrastructure.Notification.WebPush;
using ClassifiedAds.Persistence;
using ClassifiedAds.Persistence.DbConfigurations;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.UnitTests.Notification;

public sealed class WebPushNotificationTests
{
    private static readonly IOptions<WebPushOptions> Enabled = Options.Create(new WebPushOptions { Provider = "Vapid" });

    [Fact]
    public async Task OpeningDeliveryIsRecipientScopedAndDoesNotReadInbox()
    {
        using var fixture = new StoreFixture();
        var message = new WebPushMessage { UserId = "alice", Title = "Push", Body = "Body", CreatedAt = DateTime.UtcNow };
        fixture.Store.Messages.Add(message);
        var first = new WebPushDelivery { Message = message, UserId = "alice", NextAttemptAt = DateTime.UtcNow };
        var second = new WebPushDelivery { SubscriptionId = Guid.Parse("22222222-2222-4222-8222-222222222222"), Message = message, UserId = "alice", NextAttemptAt = DateTime.UtcNow };
        fixture.Store.Deliveries.AddRange(first, second);
        await fixture.Store.SaveChangesAsync(CancellationToken.None);
        var alice = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "alice") }, "test"));
        var bob = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "bob") }, "test"));
        Assert.Equal(404, Status(await NotificationEndpoints.MarkWebPushOpened(first.Id, bob, fixture.Store, CancellationToken.None)));
        Assert.Equal(204, Status(await NotificationEndpoints.MarkWebPushOpened(first.Id, alice, fixture.Store, CancellationToken.None)));
        var opened = (await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == first.Id)).OpenedAt;
        Assert.NotNull(opened);
        Assert.Equal(204, Status(await NotificationEndpoints.MarkWebPushOpened(first.Id, alice, fixture.Store, CancellationToken.None)));
        Assert.Equal(opened, (await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == first.Id)).OpenedAt);
        Assert.Null((await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == second.Id)).OpenedAt);
    }

    [Fact]
    public void FakeProviderIsTheDefaultAndNeedsNoCredentials()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddWebPushNotifications<AdsDbContext>(new ConfigurationBuilder().Build());
        using var provider = services.BuildServiceProvider();
        Assert.IsType<FakeWebPushSender>(provider.GetRequiredService<IWebPushSender>());
        Assert.True(provider.GetRequiredService<IOptions<WebPushOptions>>().Value.UsedFake());
    }

    [Theory]
    [InlineData("Unsupported")]
    [InlineData("Vapid")]
    public void InvalidProviderConfigurationFailsAtStartup(string provider)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string> { ["Provider"] = provider }).Build();
        Assert.ThrowsAny<Exception>(() => new ServiceCollection().AddWebPushNotifications<AdsDbContext>(configuration));
    }

    [Fact]
    public async Task FakeProviderPersistsWithoutContactingPushServices()
    {
        using var fixture = new StoreFixture();
        var service = new WebPushNotificationService(fixture.Store, Options.Create(new WebPushOptions()));
        var id = await service.EnqueueAsync("alice", "Title", "Body");
        Assert.Equal(id, (await fixture.Store.Messages.SingleAsync()).Id);
        Assert.Empty(await fixture.Store.Deliveries.ToListAsync());
        await new FakeWebPushSender().SendAsync(null, null, Guid.Empty, CancellationToken.None);
    }

    [Fact]
    public void PushEntitiesShareAdsContextWithEmailAndSms()
    {
        using var context = new AdsDbContext(new DbContextOptionsBuilder<AdsDbContext>().UseSqlServer("Server=unused;Database=unused").Options, NullLogger<AdsDbContext>.Instance);
        Assert.NotNull(context.Model.FindEntityType(typeof(EmailMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(SmsMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(WebPushSubscription)));
        Assert.NotNull(context.Model.FindEntityType(typeof(WebPushMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(WebPushDelivery)));
        Assert.Equal("newsequentialid()", context.Model.FindEntityType(typeof(WebPushMessage)).FindProperty(nameof(WebPushMessage.Id)).GetDefaultValueSql());
        Assert.Equal("newsequentialid()", context.Model.FindEntityType(typeof(WebPushDelivery)).FindProperty(nameof(WebPushDelivery.Id)).GetDefaultValueSql());
    }

    [Fact]
    public async Task RegistrationCannotOverwriteAnotherUsersInstallation()
    {
        using var fixture = new StoreFixture();
        Assert.Equal(200, Status(await Register(fixture.Store, "alice", "token-a")));
        Assert.Equal(409, Status(await Register(fixture.Store, "bob", "token-a")));
        Assert.Equal("alice", (await fixture.Store.Subscriptions.SingleAsync()).UserId);
    }

    [Fact]
    public async Task RemovedSubscriptionStopsQueuedDelivery()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "shared-token");
        var old = (await fixture.Store.Subscriptions.SingleAsync()).Id;
        await new WebPushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Private", "Old account");
        await fixture.Store.Subscriptions.Where(x => x.Id == old).ExecuteDeleteAsync();
        await Register(fixture.Store, "bob", "new-subscription");
        var sender = new RecordingSender();
        await WebPushDeliveryWorker.DeliverAsync(fixture.Store, sender, CancellationToken.None);
        Assert.Empty(sender.Recipients);
        Assert.Equal("bob", (await fixture.Store.Subscriptions.AsNoTracking().SingleAsync()).UserId);
    }

    [Fact]
    public async Task InboxAndDeliveryQueueAreScopedToRecipient()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "token-a");
        await Register(fixture.Store, "bob", "token-b");
        var id = await new WebPushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Update", "Details");
        Assert.Equal(id, (await fixture.Store.Messages.SingleAsync()).Id);
        Assert.Equal("alice", (await fixture.Store.Deliveries.SingleAsync()).UserId);
        Assert.NotNull(id);
        Assert.NotEqual(Guid.Empty, id.Value);
        var delivery = await fixture.Store.Deliveries.AsNoTracking().SingleAsync();
        Assert.NotEqual(Guid.Empty, delivery.Id);
        Assert.Equal(id.Value, delivery.MessageId);
        var sender = new RecordingSender();
        await WebPushDeliveryWorker.DeliverAsync(fixture.Store, sender, CancellationToken.None);
        Assert.Equal(new[] { "alice" }, sender.Recipients);
        Assert.Equal((await fixture.Store.Deliveries.SingleAsync()).Id, Assert.Single(sender.DeliveryIds));
        Assert.NotNull((await fixture.Store.Deliveries.AsNoTracking().SingleAsync()).CompletedAt);
        await WebPushDeliveryWorker.DeliverAsync(fixture.Store, sender, CancellationToken.None);
        Assert.Single(sender.Recipients);
    }

    [Fact]
    public async Task TransientFailureIsRetriedWithoutRecordingSensitiveExceptionText()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "token-a");
        await new WebPushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Update", "Details");
        await WebPushDeliveryWorker.DeliverAsync(fixture.Store, new RecordingSender { Fail = true }, CancellationToken.None);
        var delivery = await fixture.Store.Deliveries.AsNoTracking().SingleAsync();
        Assert.Null(delivery.CompletedAt);
        Assert.Equal(1, delivery.Attempts);
        Assert.Equal("DeliveryFailed", delivery.LastError);
        Assert.True(delivery.NextAttemptAt > DateTime.UtcNow);
    }

    [Theory]
    [InlineData("")]
    [InlineData(" ")]
    public async Task EmptyNotificationTitlesAreRejected(string title)
    {
        using var fixture = new StoreFixture();
        await Assert.ThrowsAsync<ArgumentException>(() => new WebPushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", title, "Details"));
        Assert.Empty(fixture.Store.Messages);
    }

    [Fact]
    public async Task RegistrationReturnsDatabaseIdAndRetriesRecoverIt()
    {
        using var fixture = new StoreFixture();
        var result = await Register(fixture.Store, "alice", "retry-token");
        var saved = await fixture.Store.Subscriptions.AsNoTracking().SingleAsync();
        Assert.NotEqual(Guid.Empty, saved.Id);
        var response = System.Text.Json.JsonSerializer.SerializeToElement(((IValueHttpResult)result).Value);
        Assert.Equal(saved.Id, response.GetProperty("id").GetGuid());
        var retry = await Register(fixture.Store, "alice", "retry-token");
        var repeated = System.Text.Json.JsonSerializer.SerializeToElement(((IValueHttpResult)retry).Value);
        Assert.Equal(saved.Id, repeated.GetProperty("id").GetGuid());
        Assert.Single(await fixture.Store.Subscriptions.ToListAsync());
    }

    private static int? Status(IResult result) => ((IStatusCodeHttpResult)result).StatusCode;

    private static Task<IResult> Register(WebPushStore store, string user, string token) => WebPushEndpoints.Register(
        new WebPushRegistration("https://fcm.googleapis.com/wp/" + token, PublicKey, AuthKey),
        new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", user) }, "test")), store, Enabled, CancellationToken.None);

    private static readonly string PublicKey = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    private static readonly string AuthKey = Convert.ToBase64String(new byte[16]);

    [Theory]
    [InlineData("https://localhost/private")]
    [InlineData("http://fcm.googleapis.com/wp/test")]
    [InlineData("https://fcm.googleapis.com.evil.example/wp/test")]
    [InlineData("https://user:password@fcm.googleapis.com/wp/test")]
    [InlineData("https://fcm.googleapis.com:444/wp/test")]
    public void RejectsUntrustedEndpoints(string endpoint)
    {
        Assert.False(WebPushEndpoints.ValidEndpoint(endpoint));
    }

    [Theory]
    [InlineData("https://fcm.googleapis.com/wp/test")]
    [InlineData("https://updates.push.services.mozilla.com/wpush/v2/test")]
    [InlineData("https://wns2.notify.windows.com/w/?token=test")]
    [InlineData("https://web.push.apple.com/test")]
    public void AcceptsSupportedBrowserPushEndpoints(string endpoint)
    {
        Assert.True(WebPushEndpoints.ValidEndpoint(endpoint));
    }

    [Fact]
    public async Task CannotTakeOverAnotherUsersSubscription()
    {
        using var fixture = new StoreFixture();
        Assert.Equal(200, Status(await Register(fixture.Store, "alice", "same-endpoint")));
        Assert.Equal(409, Status(await Register(fixture.Store, "bob", "same-endpoint")));
        Assert.Equal(409, Status(await Register(fixture.Store, "bob", "same-endpoint")));
        Assert.Equal("alice", (await fixture.Store.Subscriptions.SingleAsync()).UserId);
    }

    [Theory]
    [InlineData(System.Net.HttpStatusCode.NotFound)]
    [InlineData(System.Net.HttpStatusCode.Gone)]
    public async Task ExpiredSubscriptionsAreRemoved(System.Net.HttpStatusCode status)
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "expired");
        await new WebPushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Title", "Body");
        await WebPushDeliveryWorker.DeliverAsync(fixture.Store, new ExpiredSender(status), CancellationToken.None);
        Assert.Empty(await fixture.Store.Subscriptions.ToListAsync());
        var delivery = await fixture.Store.Deliveries.AsNoTracking().SingleAsync();
        Assert.NotNull(delivery.CompletedAt);
        Assert.Equal("Unregistered", delivery.LastError);
    }

    private sealed class ExpiredSender(System.Net.HttpStatusCode status) : IWebPushSender
    {
        public Task SendAsync(WebPushSubscription subscription, WebPushMessage message, Guid deliveryId, CancellationToken cancellationToken)
        {
            throw new System.Net.Http.HttpRequestException("Do not store provider response", null, status);
        }
    }

    private sealed class RecordingSender : IWebPushSender
    {
        public bool Fail { get; set; }

        public List<string> Recipients { get; } = new();

        public List<Guid> DeliveryIds { get; } = new();

        public Task SendAsync(WebPushSubscription device, WebPushMessage message, Guid deliveryId, CancellationToken cancellationToken)
        {
            if (Fail)
            {
                throw new InvalidOperationException("Sensitive provider response must not be stored.");
            }

            Recipients.Add(device.UserId);
            DeliveryIds.Add(deliveryId);
            return Task.CompletedTask;
        }
    }

    private sealed class StoreFixture : IDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly NotificationTestContext _context;

        public StoreFixture()
        {
            _connection.Open();
            _context = new NotificationTestContext(new DbContextOptionsBuilder<AdsDbContext>().UseSqlite(_connection).Options);
            _context.Database.EnsureCreated();
            Store = new WebPushStore(_context);
        }

        public WebPushStore Store { get; }

        public void Dispose()
        {
            _context.Dispose();
            _connection.Dispose();
        }
    }

    // Isolate relational queue behavior from unrelated SQL Server-specific application tables.
    private sealed class NotificationTestContext : AdsDbContext
    {
        public NotificationTestContext(DbContextOptions<AdsDbContext> options) : base(options, NullLogger<AdsDbContext>.Instance)
        {
        }

        protected override void OnModelCreating(ModelBuilder builder)
        {
            builder.ApplyConfiguration(new NotificationMessageConfiguration());
            builder.Entity<NotificationMessage>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
            var configuration = new WebPushNotificationConfiguration();
            builder.ApplyConfiguration<WebPushSubscription>(configuration);
            builder.ApplyConfiguration<WebPushMessage>(configuration);
            builder.ApplyConfiguration<WebPushDelivery>(configuration);

            // SQLite generates IDs in the database too; SQL Server uses newsequentialid().
            builder.Entity<WebPushSubscription>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
            builder.Entity<WebPushMessage>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
            builder.Entity<WebPushDelivery>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
        }
    }
}
