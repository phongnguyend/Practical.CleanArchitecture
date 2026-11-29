using ClassifiedAds.ApiIntegrationTests.Models.ConfigurationEntries;
using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Xunit;

namespace ClassifiedAds.ApiIntegrationTests.WebAPI;

public class ConfigurationGroupsTests : TestBase
{
    public sealed class Group
    {
        public Guid Id { get; set; }

        public string Name { get; set; }
    }

    [Fact]
    public async Task GroupsRequireMembershipAndScopeExcelOperations()
    {
        await GetTokenAsync();
        var prefix = $"e2e-groups-{Guid.NewGuid():N}";
        Group first = null;
        Group second = null;
        ConfigurationEntryModel entry = null;
        try
        {
            first = await PostAsync<Group>("api/configurationgroups", new { Name = prefix + "-first" });
            second = await PostAsync<Group>("api/configurationgroups", new { Name = prefix + "-second" });
            using (var missing = await _httpClient.GetAsync($"api/configurationgroups/{Guid.NewGuid()}/entries/ExportAsExcel"))
            {
                Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
            }
            entry = await PostAsync<ConfigurationEntryModel>($"api/configurationgroups/{first.Id}/entries", new ConfigurationEntryModel { Key = prefix, Value = "value" });
            Assert.Equal(first.Id, entry.GroupId);
            using (var nonEmpty = await _httpClient.DeleteAsync($"api/configurationgroups/{first.Id}"))
            {
                Assert.Equal(HttpStatusCode.Conflict, nonEmpty.StatusCode);
            }

            var renamed = await PutAsync<Group>($"api/configurationgroups/{first.Id}", new { Name = prefix + "-renamed" });
            Assert.Equal(prefix + "-renamed", renamed.Name);
            Assert.Empty(await GetAsync<List<ConfigurationEntryModel>>($"api/configurationgroups/{second.Id}/entries"));
            using (var export = await _httpClient.GetAsync($"api/configurationgroups/{first.Id}/entries/ExportAsExcel"))
            {
                export.EnsureSuccessStatusCode();
                using var form = new MultipartFormDataContent();
                using var file = new ByteArrayContent(await export.Content.ReadAsByteArrayAsync());
                form.Add(file, "formFile", "settings.xlsx");
                using var response = await _httpClient.PostAsync($"api/configurationgroups/{second.Id}/entries/ImportExcel", form);
                response.EnsureSuccessStatusCode();
                var preview = await response.Content.ReadFromJsonAsync<List<ConfigurationEntryModel>>();
                var imported = Assert.Single(preview);
                Assert.Equal(prefix, imported.Key);
                Assert.Equal(second.Id, imported.GroupId);
            }

            Assert.Empty(await GetAsync<List<ConfigurationEntryModel>>($"api/configurationgroups/{second.Id}/entries"));
            var otherEntry = $"api/configurationgroups/{second.Id}/entries/{entry.Id}";
            using (var wrongRead = await _httpClient.GetAsync(otherEntry))
            {
                Assert.Equal(HttpStatusCode.NotFound, wrongRead.StatusCode);
            }

            using (var wrongDelete = await _httpClient.DeleteAsync(otherEntry))
            {
                Assert.Equal(HttpStatusCode.NotFound, wrongDelete.StatusCode);
            }

            using (var wrongUpdate = await _httpClient.PutAsJsonAsync(otherEntry, entry))
            {
                Assert.Equal(HttpStatusCode.NotFound, wrongUpdate.StatusCode);
            }

            using (var mismatch = await _httpClient.PutAsJsonAsync($"api/configurationgroups/{first.Id}/entries/{entry.Id}", new { GroupId = second.Id, entry.Key, entry.Value }))
            {
                Assert.Equal(HttpStatusCode.BadRequest, mismatch.StatusCode);
            }

            var unchanged = await GetAsync<ConfigurationEntryModel>($"api/configurationgroups/{first.Id}/entries/{entry.Id}");
            Assert.Equal(first.Id, unchanged.GroupId);
        }
        finally
        {
            try
            {
                if (entry != null)
                {
                    await DeleteAsync($"api/configurationgroups/{first.Id}/entries/{entry.Id}");
                }
            }
            finally
            {
                try
                {
                    if (first != null)
                    {
                        await DeleteAsync($"api/configurationgroups/{first.Id}");
                    }
                }
                finally
                {
                    if (second != null)
                    {
                        await DeleteAsync($"api/configurationgroups/{second.Id}");
                    }
                }
            }
        }
    }
}
