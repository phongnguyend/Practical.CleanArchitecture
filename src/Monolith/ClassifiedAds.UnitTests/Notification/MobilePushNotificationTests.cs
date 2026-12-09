using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Infrastructure.Notification;
using ClassifiedAds.Infrastructure.Notification.MobilePush;
using ClassifiedAds.Persistence;
using ClassifiedAds.Persistence.DbConfigurations;
using ClassifiedAds.WebAPI.Endpoints;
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

public sealed class MobilePushNotificationTests
{
    private static readonly IOptions<MobilePushOptions> Enabled = Options.Create(new MobilePushOptions { Provider = "Firebase", Firebase = new FirebaseMobilePushOptions { ProjectId = "test-project" } });

    [Fact]
    public async Task OpeningDeliveryIsRecipientScopedAndDoesNotReadInbox()
    {
        using var fixture = new StoreFixture();
        await fixture.Inbox.CreateAsync("alice", "Inbox", "Unread");
        var message = new MobilePushMessage { UserId = "alice", Title = "Push", Body = "Body", CreatedAt = DateTime.UtcNow };
        fixture.Store.Messages.Add(message);
        var first = new MobilePushDelivery { Message = message, UserId = "alice", NextAttemptAt = DateTime.UtcNow };
        var second = new MobilePushDelivery { DeviceId = Guid.Parse("22222222-2222-4222-8222-222222222222"), Message = message, UserId = "alice", NextAttemptAt = DateTime.UtcNow };
        fixture.Store.Deliveries.AddRange(first, second);
        await fixture.Store.SaveChangesAsync(CancellationToken.None);
        var alice = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "alice") }, "test"));
        var bob = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "bob") }, "test"));
        Assert.Equal(404, Status(await NotificationEndpoints.MarkMobilePushOpened(first.Id, bob, fixture.Store, CancellationToken.None)));
        Assert.Equal(204, Status(await NotificationEndpoints.MarkMobilePushOpened(first.Id, alice, fixture.Store, CancellationToken.None)));
        var opened = (await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == first.Id)).OpenedAt;
        Assert.NotNull(opened);
        Assert.Equal(204, Status(await NotificationEndpoints.MarkMobilePushOpened(first.Id, alice, fixture.Store, CancellationToken.None)));
        Assert.Equal(opened, (await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == first.Id)).OpenedAt);
        Assert.Null((await fixture.Store.Deliveries.AsNoTracking().SingleAsync(x => x.Id == second.Id)).OpenedAt);
        Assert.Null((await fixture.Inbox.Messages.AsNoTracking().SingleAsync()).ReadAt);
    }

    [Fact]
    public void FakeProviderIsTheDefaultAndNeedsNoCredentials()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMobilePushNotifications<AdsDbContext>(new ConfigurationBuilder().Build());
        using var provider = services.BuildServiceProvider();
        Assert.IsType<FakeMobilePushSender>(provider.GetRequiredService<IMobilePushSender>());
        Assert.True(provider.GetRequiredService<IOptions<MobilePushOptions>>().Value.UsedFake());
    }

    [Theory]
    [InlineData("Unsupported")]
    [InlineData("Firebase")]
    public void InvalidProviderConfigurationFailsAtStartup(string provider)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string> { ["Provider"] = provider }).Build();
        Assert.Throws<InvalidOperationException>(() => new ServiceCollection().AddMobilePushNotifications<AdsDbContext>(configuration));
    }

    [Fact]
    public async Task FakeProviderPersistsWithoutContactingFirebase()
    {
        using var fixture = new StoreFixture();
        var service = new MobilePushNotificationService(fixture.Store, Options.Create(new MobilePushOptions()));
        var id = await service.EnqueueAsync("alice", "Title", "Body");
        Assert.Equal(id, (await fixture.Store.Messages.SingleAsync()).Id);
        Assert.Empty(await fixture.Store.Deliveries.ToListAsync());
        await new FakeMobilePushSender().SendAsync(null, null, Guid.Empty, CancellationToken.None);
    }

    [Fact]
    public async Task InboxAndPushRecordsCanBeCreatedIndependently()
    {
        using var fixture = new StoreFixture();
        var id = await fixture.Inbox.CreateAsync("alice", "Inbox only", "Body");
        Assert.Empty(await fixture.Store.Messages.ToListAsync());
        await new MobilePushNotificationService(fixture.Store, Options.Create(new MobilePushOptions())).EnqueueAsync("alice", "Push only", "Body");
        Assert.Equal(id, (await fixture.Inbox.Messages.SingleAsync()).Id);
        Assert.Single(await fixture.Store.Messages.ToListAsync());
    }

    [Fact]
    public async Task InboxMetadataDefaultsToGeneralAndPreservesJsonPayload()
    {
        using var fixture = new StoreFixture();
        var generalId = await fixture.Inbox.CreateAsync("alice", "General message", "Body");
        var general = await fixture.Inbox.Messages.SingleAsync(x => x.Id == generalId);
        Assert.Equal("General", general.MessageType);
        Assert.Null(general.JsonPayload);

        const string payload = "{\"productId\":\"example\",\"operation\":\"updated\"}";
        var customId = await fixture.Inbox.CreateAsync("alice", "Product updated", "Body", "ProductUpdated", payload);
        var custom = await fixture.Inbox.Messages.SingleAsync(x => x.Id == customId);
        Assert.Equal("ProductUpdated", custom.MessageType);
        Assert.Equal(payload, custom.JsonPayload);
        Assert.Empty(await fixture.Store.Messages.ToListAsync());
        await Assert.ThrowsAnyAsync<System.Text.Json.JsonException>(() => fixture.Inbox.CreateAsync("alice", "Invalid payload", "Body", jsonPayload: "not-json"));
        Assert.Equal(2, await fixture.Inbox.Messages.CountAsync());
    }

    [Fact]
    public async Task ReadStateIsScopedToRecipientAndIdempotent()
    {
        using var fixture = new StoreFixture();
        var id = await fixture.Inbox.CreateAsync("alice", "Private", "Body");
        var alice = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "alice") }, "test"));
        var bob = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "bob") }, "test"));
        Assert.Equal(404, Status(await NotificationEndpoints.MarkRead(id, bob, fixture.Inbox, CancellationToken.None)));
        Assert.Null((await fixture.Inbox.Messages.AsNoTracking().SingleAsync()).ReadAt);
        Assert.Equal(204, Status(await NotificationEndpoints.MarkRead(id, alice, fixture.Inbox, CancellationToken.None)));
        var readAt = (await fixture.Inbox.Messages.AsNoTracking().SingleAsync()).ReadAt;
        Assert.NotNull(readAt);
        Assert.Equal(204, Status(await NotificationEndpoints.MarkRead(id, alice, fixture.Inbox, CancellationToken.None)));
        Assert.Equal(readAt, (await fixture.Inbox.Messages.AsNoTracking().SingleAsync()).ReadAt);
        var result = await NotificationEndpoints.GetInbox(bob, fixture.Inbox, 1, CancellationToken.None);
        var payload = System.Text.Json.JsonSerializer.Serialize(((IValueHttpResult)result).Value);
        Assert.DoesNotContain("Private", payload);
        Assert.Contains("\"unreadCount\":0", payload);
    }

    [Fact]
    public void PushEntitiesShareAdsContextWithEmailAndSms()
    {
        using var context = new AdsDbContext(new DbContextOptionsBuilder<AdsDbContext>().UseSqlServer("Server=unused;Database=unused").Options, NullLogger<AdsDbContext>.Instance);
        Assert.NotNull(context.Model.FindEntityType(typeof(EmailMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(SmsMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(MobilePushDevice)));
        Assert.NotNull(context.Model.FindEntityType(typeof(MobilePushMessage)));
        Assert.NotNull(context.Model.FindEntityType(typeof(MobilePushDelivery)));
        Assert.Equal("newsequentialid()", context.Model.FindEntityType(typeof(MobilePushMessage)).FindProperty(nameof(MobilePushMessage.Id)).GetDefaultValueSql());
        Assert.Equal("newsequentialid()", context.Model.FindEntityType(typeof(MobilePushDelivery)).FindProperty(nameof(MobilePushDelivery.Id)).GetDefaultValueSql());
    }

    [Fact]
    public async Task RegistrationCannotOverwriteAnotherUsersInstallation()
    {
        using var fixture = new StoreFixture();
        Assert.Equal(200, Status(await Register(fixture.Store, "alice", "token-a")));
        var id = (await fixture.Store.Devices.SingleAsync()).Id;
        Assert.Equal(409, Status(await Register(fixture.Store, "bob", "token-b", id)));
        Assert.Equal("alice", (await fixture.Store.Devices.SingleAsync()).UserId);
    }

    [Fact]
    public async Task ReusedTokenCannotTakeOverAnotherAccount()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "shared-token");
        Assert.Equal(409, Status(await Register(fixture.Store, "bob", "shared-token")));
        Assert.Equal("alice", (await fixture.Store.Devices.AsNoTracking().SingleAsync()).UserId);
    }

    [Fact]
    public async Task InboxAndDeliveryQueueAreScopedToRecipient()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "token-a");
        await Register(fixture.Store, "bob", "token-b");
        var id = await new MobilePushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Update", "Details");
        Assert.Equal(id, (await fixture.Store.Messages.SingleAsync()).Id);
        Assert.Equal("alice", (await fixture.Store.Deliveries.SingleAsync()).UserId);
        Assert.NotNull(id);
        Assert.NotEqual(Guid.Empty, id.Value);
        var delivery = await fixture.Store.Deliveries.AsNoTracking().SingleAsync();
        Assert.NotEqual(Guid.Empty, delivery.Id);
        Assert.Equal(id.Value, delivery.MessageId);
        var sender = new RecordingSender();
        await MobilePushDeliveryWorker.DeliverAsync(fixture.Store, sender, CancellationToken.None);
        Assert.Equal(new[] { "alice" }, sender.Recipients);
        Assert.Equal((await fixture.Store.Deliveries.SingleAsync()).Id, Assert.Single(sender.DeliveryIds));
        Assert.NotNull((await fixture.Store.Deliveries.AsNoTracking().SingleAsync()).CompletedAt);
        await MobilePushDeliveryWorker.DeliverAsync(fixture.Store, sender, CancellationToken.None);
        Assert.Single(sender.Recipients);
    }

    [Fact]
    public async Task TransientFailureIsRetriedWithoutRecordingSensitiveExceptionText()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "token-a");
        await new MobilePushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", "Update", "Details");
        await MobilePushDeliveryWorker.DeliverAsync(fixture.Store, new RecordingSender { Fail = true }, CancellationToken.None);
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
        await Assert.ThrowsAsync<ArgumentException>(() => new MobilePushNotificationService(fixture.Store, Enabled).EnqueueAsync("alice", title, "Details"));
        Assert.Empty(fixture.Store.Messages);
    }

    [Theory]
    [InlineData("", "Body")]
    [InlineData("Title", " ")]
    public async Task PlaygroundRejectsInvalidMessages(string title, string body)
    {
        using var fixture = new StoreFixture();
        var service = new MobilePushNotificationService(fixture.Store, Options.Create(new MobilePushOptions()));
        var user = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "alice") }, "test"));
        var result = await NotificationPlaygroundEndpoints.QueueMobilePush(new QueueMobilePushRequest(title, body), user, service, fixture.Inbox, CancellationToken.None);
        Assert.Equal(400, Status(result));
        Assert.Empty(await fixture.Store.Messages.ToListAsync());
    }

    [Fact]
    public async Task PlaygroundUsesAuthenticatedRecipientAndTrimsContent()
    {
        using var fixture = new StoreFixture();
        var service = new MobilePushNotificationService(fixture.Store, Options.Create(new MobilePushOptions()));
        var user = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "alice") }, "test"));
        var result = await NotificationPlaygroundEndpoints.QueueMobilePush(new QueueMobilePushRequest(" Title ", " Body "), user, service, fixture.Inbox, CancellationToken.None);
        Assert.Equal(202, Status(result));
        var message = await fixture.Store.Messages.SingleAsync();
        Assert.Equal("alice", message.UserId);
        Assert.Equal("Title", message.Title);
        Assert.Equal("Body", message.Body);
        var inboxMessage = await fixture.Inbox.Messages.SingleAsync();
        Assert.Equal("alice", inboxMessage.UserId);
        Assert.Equal("Title", inboxMessage.Title);
        Assert.NotEqual(message.Id, inboxMessage.Id);
    }

    [Fact]
    public async Task PlaygroundRequiresSubject()
    {
        using var fixture = new StoreFixture();
        var service = new MobilePushNotificationService(fixture.Store, Options.Create(new MobilePushOptions()));
        var result = await NotificationPlaygroundEndpoints.QueueMobilePush(new QueueMobilePushRequest("Title", "Body"), new ClaimsPrincipal(), service, fixture.Inbox, CancellationToken.None);
        Assert.IsType<Microsoft.AspNetCore.Http.HttpResults.ForbidHttpResult>(result);
        Assert.Empty(await fixture.Store.Messages.ToListAsync());
    }

    [Fact]
    public async Task RegistrationReturnsDatabaseIdAndRetriesRecoverIt()
    {
        using var fixture = new StoreFixture();
        var result = await Register(fixture.Store, "alice", "retry-token");
        var saved = await fixture.Store.Devices.AsNoTracking().SingleAsync();
        Assert.NotEqual(Guid.Empty, saved.Id);
        var response = System.Text.Json.JsonSerializer.SerializeToElement(((IValueHttpResult)result).Value);
        Assert.Equal(saved.Id, response.GetProperty("id").GetGuid());
        var retry = await Register(fixture.Store, "alice", "retry-token");
        var repeated = System.Text.Json.JsonSerializer.SerializeToElement(((IValueHttpResult)retry).Value);
        Assert.Equal(saved.Id, repeated.GetProperty("id").GetGuid());
        Assert.Single(await fixture.Store.Devices.ToListAsync());
    }

    [Fact]
    public async Task TokenRotationReusesOnlyTheAuthenticatedUsersRecord()
    {
        using var fixture = new StoreFixture();
        await Register(fixture.Store, "alice", "old-token");
        var id = (await fixture.Store.Devices.SingleAsync()).Id;
        Assert.Equal(200, Status(await Register(fixture.Store, "alice", "new-token", id)));
        var device = await fixture.Store.Devices.AsNoTracking().SingleAsync();
        Assert.Equal(id, device.Id);
        Assert.Equal("new-token", device.Token);
    }

    private static int? Status(IResult result) => ((IStatusCodeHttpResult)result).StatusCode;

    private static Task<IResult> Register(MobilePushStore store, string user, string token, Guid? id = null) => MobilePushEndpoints.Register(new MobilePushDeviceRegistration("Kotlin", "android", token, id), new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", user) }, "test")), store, Enabled, CancellationToken.None);

    private sealed class RecordingSender : IMobilePushSender
    {
        public bool Fail { get; set; }

        public List<string> Recipients { get; } = new();

        public List<Guid> DeliveryIds { get; } = new();

        public Task SendAsync(MobilePushDevice device, MobilePushMessage message, Guid deliveryId, CancellationToken cancellationToken)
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
            Store = new MobilePushStore(_context);
            Inbox = new NotificationStore(_context);
        }

        public MobilePushStore Store { get; }

        public NotificationStore Inbox { get; }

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
            var configuration = new MobilePushNotificationConfiguration();
            builder.ApplyConfiguration<MobilePushDevice>(configuration);
            builder.ApplyConfiguration<MobilePushMessage>(configuration);
            builder.ApplyConfiguration<MobilePushDelivery>(configuration);

            // SQLite generates IDs in the database too; SQL Server uses newsequentialid().
            builder.Entity<MobilePushDevice>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
            builder.Entity<MobilePushMessage>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
            builder.Entity<MobilePushDelivery>().Property(x => x.Id).HasDefaultValueSql("(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(2)) || '-' || hex(randomblob(6)))");
        }
    }
}
