using ClassifiedAds.Blazor.Modules.Core.Services;
using Microsoft.AspNetCore.SignalR.Client;
using System;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Notifications;

public sealed class NotificationInboxState
{
    internal HubConnection NotificationHub { get; set; }

    public HubConnectionState SignalRStatus => NotificationHub?.State ?? HubConnectionState.Disconnected;

    public NotificationRefreshStatus RefreshStatus { get; } = new();

    public event Action Changed;

    public void NotifyChanged() => Changed?.Invoke();
}

public sealed class NotificationInboxService : HttpService
{
    public NotificationInboxService(HttpClient client, ITokenManager tokenManager) : base(client, tokenManager)
    {
    }

    public Task<JsonElement> LoadAsync(int page) => GetAsync<JsonElement>($"api/notifications/inbox?page={page}");

    public Task<JsonElement> CountAsync(CancellationToken cancellationToken) => GetAsync<JsonElement>("api/notifications/unread-count", cancellationToken);

    public Task<JsonElement> BrowserStatusAsync() => GetAsync<JsonElement>("api/notifications/webpush/status");

    public Task<JsonElement> RegisterBrowserAsync(JsonElement subscription) => PostAsync<JsonElement>("api/notifications/webpush/subscriptions", subscription);

    public Task RemoveBrowserAsync(string id) => DeleteAsync($"api/notifications/webpush/subscriptions/{id}");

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
