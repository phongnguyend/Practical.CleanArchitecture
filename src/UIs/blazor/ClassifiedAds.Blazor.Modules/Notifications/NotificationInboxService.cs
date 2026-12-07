using ClassifiedAds.Blazor.Modules.Core.Services;
using System;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Notifications;

public sealed class NotificationInboxState
{
    public event Action Changed;

    public void NotifyChanged() => Changed?.Invoke();
}

public sealed class NotificationInboxService : HttpService
{
    public NotificationInboxService(HttpClient client, ITokenManager tokenManager) : base(client, tokenManager)
    {
    }

    public Task<JsonElement> LoadAsync(int page) => GetAsync<JsonElement>($"api/notifications/inbox?page={page}");

    public Task<JsonElement> CountAsync() => GetAsync<JsonElement>("api/notifications/unread-count");

    public async Task MarkPushOpenedAsync(string id)
    {
        await SetBearerToken();
        using var response = await _httpClient.PutAsync($"api/notifications/webpush/deliveries/{id}/opened", null);
        response.EnsureSuccessStatusCode();
    }

    public async Task MarkReadAsync(string id)
    {
        await SetBearerToken();
        using var response = await _httpClient.PutAsync($"api/notifications/inbox/{id}/read", null);
        response.EnsureSuccessStatusCode();
    }
}
