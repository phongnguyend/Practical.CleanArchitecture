using System;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.ApiIntegrationTests.WebAPI;

public class NotificationInboxTests : TestBase
{
    [Fact]
    public async Task InboxExposesPagingAndUnreadCount()
    {
        await GetTokenAsync();
        var inbox = await GetAsync<JsonElement>("api/notifications/inbox?page=1");
        Assert.InRange(inbox.GetProperty("items").GetArrayLength(), 0, 20);
        Assert.True(inbox.GetProperty("total").GetInt32() >= inbox.GetProperty("items").GetArrayLength());
        var count = await GetAsync<JsonElement>("api/notifications/unread-count");
        Assert.True(count.GetProperty("unreadCount").GetInt32() >= 0);
        using var missing = await _httpClient.PutAsync($"api/notifications/inbox/{Guid.NewGuid()}/read", null);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        foreach (var channel in new[] { "mobilepush", "webpush" })
        {
            using var delivery = await _httpClient.PutAsync($"api/notifications/{channel}/deliveries/{Guid.NewGuid()}/opened", null);
            Assert.Equal(HttpStatusCode.NotFound, delivery.StatusCode);
        }
    }

    [Fact]
    public async Task InAppPlaygroundCreatesUnreadInboxMessage()
    {
        await GetTokenAsync();
        const string path = "api/notifications/playgrounds/inapp";
        var title = $"In-App {Guid.NewGuid()}";
        const string body = "Inbox only";
        using var invalid = await _httpClient.PostAsJsonAsync(path, new { title = " ", body });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        using var response = await _httpClient.PostAsJsonAsync(path, new { title, body });
        response.EnsureSuccessStatusCode();
        var created = await response.Content.ReadFromJsonAsync<JsonElement>();
        var id = created.GetProperty("id").GetString();
        var inbox = await GetAsync<JsonElement>("api/notifications/inbox?page=1");
        var message = inbox.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("id").GetString() == id);
        Assert.Equal(title, message.GetProperty("title").GetString());
        Assert.Equal(body, message.GetProperty("body").GetString());
        Assert.Equal("General", message.GetProperty("messageType").GetString());
        Assert.Equal(JsonValueKind.Null, message.GetProperty("readAt").ValueKind);
        var recent = await GetAsync<JsonElement>(path);
        var row = recent.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("id").GetString() == id);
        Assert.Equal("Unread", row.GetProperty("status").GetString());
        using var read = await _httpClient.PutAsync($"api/notifications/inbox/{id}/read", null);
        Assert.Equal(HttpStatusCode.NoContent, read.StatusCode);
    }

    [Theory]
    [InlineData("playground")]
    [InlineData("playgrounds/webpush")]
    public async Task PlaygroundCreatesIndependentInboxMessage(string channel)
    {
        await GetTokenAsync();
        var queue = await GetAsync<JsonElement>($"api/notifications/{channel}");
        if (queue.GetProperty("provider").GetString() != "Fake")
        {
            // Never send real push messages from an API contract test.
            return;
        }

        var title = $"Inbox contract {Guid.NewGuid()}";
        using var response = await _httpClient.PostAsJsonAsync($"api/notifications/{channel}", new { title, body = "Independent notification inbox verification." });
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var queued = await response.Content.ReadFromJsonAsync<JsonElement>();
        var inbox = await GetAsync<JsonElement>("api/notifications/inbox?page=1");
        var message = inbox.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("title").GetString() == title);
        var id = message.GetProperty("id").GetString();
        Assert.NotEqual(queued.GetProperty("id").GetString(), id);
        Assert.Equal(JsonValueKind.Null, message.GetProperty("readAt").ValueKind);
        Assert.Equal("General", message.GetProperty("messageType").GetString());
        Assert.Equal(JsonValueKind.Null, message.GetProperty("jsonPayload").ValueKind);
        using var marked = await _httpClient.PutAsync($"api/notifications/inbox/{id}/read", null);
        Assert.Equal(HttpStatusCode.NoContent, marked.StatusCode);
        var readInbox = await GetAsync<JsonElement>("api/notifications/inbox?page=1");
        var readAt = readInbox.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("id").GetString() == id).GetProperty("readAt").GetString();
        Assert.NotNull(readAt);
        using var repeated = await _httpClient.PutAsync($"api/notifications/inbox/{id}/read", null);
        Assert.Equal(HttpStatusCode.NoContent, repeated.StatusCode);
        var reread = await GetAsync<JsonElement>("api/notifications/inbox?page=1");
        Assert.Equal(readAt, reread.GetProperty("items").EnumerateArray().Single(item => item.GetProperty("id").GetString() == id).GetProperty("readAt").GetString());
    }
}
