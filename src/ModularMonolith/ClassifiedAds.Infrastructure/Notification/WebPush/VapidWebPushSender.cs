using ClassifiedAds.Domain.Entities;
using Microsoft.Extensions.Options;
using System;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace ClassifiedAds.Infrastructure.Notification.WebPush;

public interface IWebPushSender
{
    Task SendAsync(WebPushSubscription subscription, WebPushMessage message, Guid deliveryId, CancellationToken cancellationToken);
}

public sealed class VapidWebPushSender : IWebPushSender
{
    private readonly HttpClient _client;
    private readonly WebPushOptions _options;

    public VapidWebPushSender(HttpClient client, IOptions<WebPushOptions> options)
    {
        _client = client;
        _options = options.Value;
    }

    public async Task SendAsync(WebPushSubscription subscription, WebPushMessage message, Guid deliveryId, CancellationToken cancellationToken)
    {
        if (!WebPushEndpoints.ValidEndpoint(subscription.Endpoint))
        {
            throw new InvalidOperationException("Unsupported push endpoint.");
        }

        var payload = JsonSerializer.SerializeToUtf8Bytes(new { title = message.Title, body = message.Body, url = $"/notifications/open/{deliveryId}", notificationId = message.Id, deliveryId });
        var encrypted = WebPushProtocol.Encrypt(payload, WebPushProtocol.Decode(subscription.P256dh), WebPushProtocol.Decode(subscription.Auth));
        using var request = new HttpRequestMessage(HttpMethod.Post, subscription.Endpoint);
        request.Headers.Authorization = AuthenticationHeaderValue.Parse(WebPushProtocol.Authorization(new Uri(subscription.Endpoint), _options.Vapid, DateTimeOffset.UtcNow));
        request.Headers.Add("TTL", "3600");
        request.Content = new ByteArrayContent(encrypted);
        request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        request.Content.Headers.ContentEncoding.Add("aes128gcm");
        using var response = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            // Do not expose provider response bodies or subscription endpoints in logs.
            throw new HttpRequestException("Web Push delivery was rejected.", null, response.StatusCode);
        }
    }
}
