using System;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.ApiIntegrationTests.WebAPI;

public class UserDevicesTests : TestBase
{
    [Fact]
    public async Task ListOmitsPrivateIdentifiersAndRegistrationRejectsBlankNames()
    {
        await GetTokenAsync();
        const string path = "api/me/devices";
        var devices = await _httpClient.GetFromJsonAsync<JsonElement[]>(path);
        Assert.NotNull(devices);
        foreach (var device in devices)
        {
            Assert.False(device.TryGetProperty("deviceIdentifier", out _));
            Assert.False(device.TryGetProperty("userId", out _));
        }

        using var response = await _httpClient.PostAsJsonAsync(path, new
        {
            DeviceIdentifier = Guid.NewGuid(),
            DeviceName = " ",
            DeviceType = "Browser",
            ApplicationName = "Test",
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
