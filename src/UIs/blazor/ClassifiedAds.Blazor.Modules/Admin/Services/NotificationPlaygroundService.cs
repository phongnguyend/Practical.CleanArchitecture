using ClassifiedAds.Blazor.Modules.Core.Services;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Admin.Services;

public class NotificationPlaygroundService : HttpService
{
    public NotificationPlaygroundService(HttpClient client, ITokenManager tokenManager)
        : base(client, tokenManager)
    {
    }

    public Task<JsonElement> LoadAsync(string channel)
    {
        return GetAsync<JsonElement>(Path(channel));
    }

    public Task<JsonElement> QueueAsync(string channel, object message)
    {
        return PostAsync<JsonElement>(Path(channel), message);
    }

    public Task<JsonElement> BrowserStatusAsync() => GetAsync<JsonElement>("api/notifications/webpush/status");

    public Task<JsonElement> RegisterBrowserAsync(JsonElement subscription) => PostAsync<JsonElement>("api/notifications/webpush/subscriptions", subscription);

    public Task RemoveBrowserAsync(string id) => DeleteAsync($"api/notifications/webpush/subscriptions/{id}");

    private static string Path(string channel)
    {
        return channel == "web-push" ? "api/notifications/playgrounds/webpush" : channel == "mobile-push" ? "api/notifications/playground" : $"api/notifications/playgrounds/{channel}";
    }
}
