using System;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.ApiIntegrationTests.WebAPI;

public class WebPushTests : TestBase
{
    [Fact]
    public async Task StatusQueueAndValidationDoNotSendNotifications()
    {
        await GetTokenAsync();
        var status = await GetAsync<JsonElement>("api/notifications/webpush/status");
        Assert.False(status.TryGetProperty("privateKey", out _));
        var enabled = status.GetProperty("enabled").GetBoolean();
        if (!enabled)
        {
            Assert.Equal("", status.GetProperty("publicKey").GetString());
        }

        var queue = await GetAsync<JsonElement>("api/notifications/playgrounds/webpush");
        Assert.Contains(queue.GetProperty("provider").GetString(), new[] { "Fake", "Vapid" });
        Assert.Equal(JsonValueKind.Array, queue.GetProperty("items").ValueKind);
        foreach (var message in new[]
        {
            new { title = "", body = "Validation only", section = "home" },
            new { title = "Validation only", body = "", section = "home" },
            new { title = "Validation only", body = "Do not send", section = "https://example.com" },
        })
        {
            using var response = await _httpClient.PostAsJsonAsync("api/notifications/playgrounds/webpush", message);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using var registration = await _httpClient.PostAsJsonAsync("api/notifications/webpush/subscriptions",
            new { endpoint = "http://localhost/internal", p256dh = "invalid", auth = "invalid" });
        Assert.Equal(enabled ? HttpStatusCode.BadRequest : HttpStatusCode.ServiceUnavailable, registration.StatusCode);

        var mobileStatus = await GetAsync<JsonElement>("api/notifications/status");
        using var device = await _httpClient.PostAsJsonAsync("api/notifications/devices",
            new { app = "Unknown", platform = "android", token = "" });
        Assert.Equal(mobileStatus.GetProperty("enabled").GetBoolean() ? HttpStatusCode.BadRequest : HttpStatusCode.ServiceUnavailable, device.StatusCode);
    }
}
