using ClassifiedAds.ApiIntegrationTests.Models.Roles;
using ClassifiedAds.ApiIntegrationTests.Models.Users;
using System;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.ApiIntegrationTests.WebAPI;

public class RolePermissionsTests : TestBase
{
    private sealed record Item(string Key, string Label);

    private sealed record Group(string Name, Item[] Permissions);

    private sealed record Grants(Group[] Groups, string[] Permissions);

    private sealed record Effective(string Key, string[] Roles);

    [Fact]
    public async Task RolePermissionsReplaceValidateAndCombineGrants()
    {
        await GetTokenAsync();
        var groups = await _httpClient.GetFromJsonAsync<Group[]>("api/permissions");
        var keys = groups.SelectMany(g => g.Permissions).Select(p => p.Key).ToList();
        const string key = "UpdateProduct";
        Assert.Contains(key, keys);
        Assert.Equal(keys.Count, keys.Distinct().Count());
        Assert.NotNull(await _httpClient.GetFromJsonAsync<Effective[]>("api/me/permissions"));

        var prefix = $"e2e-grants-{Guid.NewGuid():N}";
        var user = await PostAsync<UserModel>("api/users", new UserModel { UserName = prefix, Email = $"{prefix}@example.invalid" });
        try
        {
            var role = await PostAsync<RoleModel>("api/roles", new RoleModel { Name = $"{prefix}-role" });
            try
            {
                var path = $"api/roles/{role.Id}/permissions";
                var effective = $"api/users/{user.Id}/permissions";
                Assert.Empty((await _httpClient.GetFromJsonAsync<Grants>(path)).Permissions);
                await Save(path, new[] { key, key }, [], HttpStatusCode.NoContent);
                await Save(path, [key], [], HttpStatusCode.NoContent);
                await Save(path, [], [], HttpStatusCode.Conflict);
                await Save(path, ["Unknown"], [key], HttpStatusCode.BadRequest);
                Assert.Equal(key, Assert.Single((await _httpClient.GetFromJsonAsync<Grants>(path)).Permissions));

                var other = await PostAsync<RoleModel>("api/roles", new RoleModel { Name = $"{prefix}-second" });
                try
                {
                    await Save($"api/roles/{other.Id}/permissions", [key], [], HttpStatusCode.NoContent);
                    foreach (var id in new[] { role.Id, other.Id })
                    {
                        using var link = await _httpClient.PutAsync($"api/roles/{id}/users/{user.Id}", null);
                        Assert.Equal(HttpStatusCode.NoContent, link.StatusCode);
                    }

                    var grant = Assert.Single(await _httpClient.GetFromJsonAsync<Effective[]>(effective));
                    Assert.Equal(key, grant.Key);
                    Assert.Equal(new[] { role.Name, other.Name }, grant.Roles);
                    await Save(path, [], [key], HttpStatusCode.NoContent);
                    Assert.Empty((await _httpClient.GetFromJsonAsync<Grants>(path)).Permissions);
                    Assert.Equal(other.Name, Assert.Single(Assert.Single(await _httpClient.GetFromJsonAsync<Effective[]>(effective)).Roles));
                }
                finally
                {
                    await DeleteAsync($"api/roles/{other.Id}");
                }
            }
            finally
            {
                await DeleteAsync($"api/roles/{role.Id}");
            }
        }
        finally
        {
            await DeleteAsync($"api/users/{user.Id}");
        }
    }

    private async Task Save(string path, string[] permissions, string[] expectedPermissions, HttpStatusCode status)
    {
        using var response = await _httpClient.PutAsJsonAsync(path, new { permissions, expectedPermissions });
        Assert.Equal(status, response.StatusCode);
    }
}
