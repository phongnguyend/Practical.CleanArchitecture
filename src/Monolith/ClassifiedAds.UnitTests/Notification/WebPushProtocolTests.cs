using ClassifiedAds.Domain.Entities;
using ClassifiedAds.Infrastructure.Notification.WebPush;
using Microsoft.Extensions.Options;
using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.UnitTests.Notification;

public sealed class WebPushProtocolTests
{
    private const string Receiver = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    private const string Sender = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
    private const string SenderPrivate = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw";
    private const string Auth = "BTBZMqHH6r4Tts7J_aSIgg";

    [Fact]
    public void EncryptionMatchesRfc8291PublishedVector()
    {
        // RFC 8291 section 5 and Appendix A (public test material, not application credentials).
        var parameters = WebPushProtocol.PublicParameters(WebPushProtocol.Decode(Sender));
        parameters.D = WebPushProtocol.Decode(SenderPrivate);
        using var sender = ECDiffieHellman.Create(parameters);
        var encrypted = WebPushProtocol.Encrypt(Encoding.ASCII.GetBytes("When I grow up, I want to be a watermelon"),
            WebPushProtocol.Decode(Receiver), WebPushProtocol.Decode(Auth), sender, WebPushProtocol.Decode("DGv6ra1nlYgDCS1FRnbzlw"));
        Assert.Equal("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN", WebPushProtocol.Encode(encrypted));
    }

    [Fact]
    public void EachMessageUsesFreshSaltAndEphemeralKey()
    {
        var payload = Encoding.UTF8.GetBytes("Private message");
        var first = WebPushProtocol.Encrypt(payload, WebPushProtocol.Decode(Receiver), WebPushProtocol.Decode(Auth));
        var second = WebPushProtocol.Encrypt(payload, WebPushProtocol.Decode(Receiver), WebPushProtocol.Decode(Auth));
        Assert.False(first.Take(16).SequenceEqual(second.Take(16)));
        Assert.False(first.Skip(21).Take(65).SequenceEqual(second.Skip(21).Take(65)));
        Assert.False(first.SequenceEqual(second));
        Assert.Equal(86 + payload.Length + 17, first.Length);
    }

    [Fact]
    public void RejectsOversizedPayloadAndInvalidCurvePoint()
    {
        Assert.Throws<ArgumentException>(() => WebPushProtocol.Encrypt(new byte[3994], WebPushProtocol.Decode(Receiver), WebPushProtocol.Decode(Auth)));
        Assert.ThrowsAny<Exception>(() => WebPushProtocol.Encrypt(new byte[1], new byte[] { 4 }.Concat(new byte[64]).ToArray(), WebPushProtocol.Decode(Auth)));
    }

    [Fact]
    public void VapidHasCorrectAudienceExpiryAndVerifiableEs256Signature()
    {
        var options = new VapidOptions { PublicKey = Sender, PrivateKey = SenderPrivate, Subject = "mailto:test@example.com" };
        WebPushProtocol.Validate(options);
        var now = DateTimeOffset.UtcNow;
        var authorization = WebPushProtocol.Authorization(new Uri("https://fcm.googleapis.com/wp/subscription"), options, now);
        Assert.StartsWith("vapid t=", authorization);
        var parts = authorization[8..].Split(", k=");
        Assert.Equal(Sender, parts[1]);
        var jwt = parts[0].Split('.');
        using var header = JsonDocument.Parse(WebPushProtocol.Decode(jwt[0]));
        using var claims = JsonDocument.Parse(WebPushProtocol.Decode(jwt[1]));
        Assert.Equal("ES256", header.RootElement.GetProperty("alg").GetString());
        Assert.Equal("https://fcm.googleapis.com", claims.RootElement.GetProperty("aud").GetString());
        Assert.Equal(now.AddHours(12).ToUnixTimeSeconds(), claims.RootElement.GetProperty("exp").GetInt64());
        Assert.Equal(options.Subject, claims.RootElement.GetProperty("sub").GetString());
        using var verifier = ECDsa.Create(WebPushProtocol.PublicParameters(WebPushProtocol.Decode(Sender)));
        Assert.True(verifier.VerifyData(Encoding.ASCII.GetBytes(jwt[0] + "." + jwt[1]), WebPushProtocol.Decode(jwt[2]), HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
    }

    [Theory]
    [InlineData(HttpStatusCode.Created)]
    [InlineData(HttpStatusCode.Gone)]
    public async Task SenderUsesEncryptedHttpRequestAndExposesOnlyStatusOnFailure(HttpStatusCode status)
    {
        using var handler = new RecordingHandler(status);
        using var client = new HttpClient(handler);
        var sender = new VapidWebPushSender(client, Options.Create(new WebPushOptions
        {
            Provider = "Vapid",
            Vapid = new VapidOptions { PublicKey = Sender, PrivateKey = SenderPrivate, Subject = "mailto:test@example.com" },
        }));
        var subscription = new WebPushSubscription { Endpoint = "https://fcm.googleapis.com/wp/test", P256dh = Receiver, Auth = Auth };
        var message = new WebPushMessage { Title = "Test", Body = "Private message" };
        if (status == HttpStatusCode.Gone)
        {
            var error = await Assert.ThrowsAsync<HttpRequestException>(() => sender.SendAsync(subscription, message, Guid.Empty, CancellationToken.None));
            Assert.Equal(status, error.StatusCode);
            Assert.DoesNotContain("provider-secret", error.Message);
        }
        else
        {
            await sender.SendAsync(subscription, message, Guid.Empty, CancellationToken.None);
        }

        Assert.Equal(1, handler.Calls);
    }

    [Fact]
    public void StartupRejectsMismatchedVapidKeyPair()
    {
        using var other = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var options = new VapidOptions
        {
            Subject = "mailto:test@example.com",
            PublicKey = Sender,
            PrivateKey = WebPushProtocol.Encode(other.ExportParameters(true).D),
        };
        Assert.ThrowsAny<Exception>(() => WebPushProtocol.Validate(options));
    }

    private sealed class RecordingHandler(HttpStatusCode status) : HttpMessageHandler
    {
        public int Calls { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Calls++;
            Assert.Equal(HttpMethod.Post, request.Method);
            Assert.Equal("vapid", request.Headers.Authorization.Scheme);
            Assert.Equal("3600", request.Headers.GetValues("TTL").Single());
            Assert.Equal("aes128gcm", request.Content.Headers.ContentEncoding.Single());
            Assert.Equal("application/octet-stream", request.Content.Headers.ContentType.MediaType);
            var body = await request.Content.ReadAsByteArrayAsync(cancellationToken);
            Assert.True(body.Length <= 4096);
            Assert.DoesNotContain("Private message", Encoding.UTF8.GetString(body));
            return new HttpResponseMessage(status) { Content = new StringContent("provider-secret") };
        }
    }
}
