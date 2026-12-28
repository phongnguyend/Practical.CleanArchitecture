using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Core.Services;

public sealed class UserDeviceService(HttpClient httpClient, ITokenManager tokenManager) : HttpService(httpClient, tokenManager)
{
    public Task RegisterAsync(JsonElement device) => PostAsync<JsonElement>("api/me/devices", device);
}
