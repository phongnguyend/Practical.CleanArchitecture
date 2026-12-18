using ClassifiedAds.CrossCuttingConcerns.ExtensionMethods;
using Microsoft.AspNetCore.Components.Forms;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Core.Services;

public class HttpService
{
    protected readonly HttpClient _httpClient;
    protected readonly ITokenManager _tokenManager;

    public HttpService(HttpClient httpClient, ITokenManager tokenManager)
    {
        _httpClient = httpClient;
        _tokenManager = tokenManager;
    }

    public async Task<string> GetAccessToken()
    {
        var token = await _tokenManager.GetToken();

        if (token.TokenExpired)
        {
            await _tokenManager.RefreshToken();
            token = await _tokenManager.GetToken();
        }

        return token.AccessToken;
    }

    protected async Task SetBearerToken()
    {
        if (_tokenManager.AttachTokenAutomatically)
        {
            return;
        }

        var accessToken = await GetAccessToken();
        if (accessToken != null)
        {
            _httpClient.UseBearerToken(accessToken);
        }
    }

    protected async Task<T> GetAsync<T>(string url, CancellationToken cancellationToken = default)
    {
        await SetBearerToken();

        using var response = await _httpClient.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        response.EnsureSuccessStatusCode();

        return await response.Content.ReadAs<T>(cancellationToken);
    }

    protected async Task<T> PostAsync<T>(string url, object data = null)
    {
        await SetBearerToken();

        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        if (data != null)
        {
            request.Content = data.AsJsonContent();
        }

        var response = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        response.EnsureSuccessStatusCode();
        var createdObject = await response.Content.ReadAs<T>();
        return createdObject;
    }

    public async Task<T> PutAsync<T>(string url, object data)
    {
        await SetBearerToken();

        var request = new HttpRequestMessage(HttpMethod.Put, url);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        request.Content = data.AsJsonContent();

        var response = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        response.EnsureSuccessStatusCode();
        var updatedObject = await response.Content.ReadAs<T>();
        return updatedObject;
    }

    protected async Task<T> UploadAsync<T>(string url, IBrowserFile file)
    {
        await SetBearerToken();
        using var stream = file.OpenReadStream(10 * 1024 * 1024);
        using var content = new MultipartFormDataContent();
        content.Add(new StreamContent(stream), "FormFile", file.Name);
        using var response = await _httpClient.PostAsync(url, content);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAs<T>();
    }

    protected async Task DeleteAsync(string url)
    {
        await SetBearerToken();

        var request = new HttpRequestMessage(HttpMethod.Delete, url);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var response = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        response.EnsureSuccessStatusCode();
    }
}
