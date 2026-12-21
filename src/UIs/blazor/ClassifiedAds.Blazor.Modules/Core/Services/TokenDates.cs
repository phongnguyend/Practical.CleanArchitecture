using System;
using System.Buffers.Text;
using System.Text.Json;

namespace ClassifiedAds.Blazor.Modules.Core.Services;

public sealed record TokenDates(DateTime? IssuedAt, DateTime? ExpiresAt)
{
    // For display only. Opaque and encrypted tokens have no readable claims.
    public static TokenDates Read(string token, DateTimeOffset? expiresAt = null)
    {
        var fallback = expiresAt is { } date && date != default ? date.UtcDateTime : (DateTime?)null;
        var parts = token?.Split('.');
        if (parts?.Length == 3)
        {
            try
            {
                using var json = JsonDocument.Parse(Base64Url.DecodeFromChars(parts[1]));
                if (json.RootElement.ValueKind == JsonValueKind.Object)
                {
                    return new TokenDates(Claim(json.RootElement, "iat"), Claim(json.RootElement, "exp") ?? fallback);
                }
            }
            catch (Exception error) when (error is FormatException or JsonException)
            {
                // Fall back to the expiry returned with the token response.
            }
        }

        return new TokenDates(null, fallback);
    }

    private static DateTime? Claim(JsonElement claims, string name)
    {
        if (claims.TryGetProperty(name, out var claim) && claim.ValueKind == JsonValueKind.Number &&
            claim.TryGetInt64(out var seconds) && seconds is >= 0 and <= 253402300799)
        {
            return DateTimeOffset.FromUnixTimeSeconds(seconds).UtcDateTime;
        }

        return null;
    }
}
