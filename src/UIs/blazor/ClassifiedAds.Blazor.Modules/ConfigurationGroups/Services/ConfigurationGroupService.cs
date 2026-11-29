using ClassifiedAds.Blazor.Modules.ConfigurationGroups.Models;
using ClassifiedAds.Blazor.Modules.Core.Services;
using ClassifiedAds.Blazor.Modules.Files.Models;
using Microsoft.AspNetCore.Components.Forms;
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.ConfigurationGroups.Services;

public class ConfigurationGroupService : HttpService
{
    public ConfigurationGroupService(HttpClient httpClient, ITokenManager tokenManager)
        : base(httpClient, tokenManager)
    {
    }

    public Task<List<ConfigurationGroupModel>> GetGroupsAsync() => GetAsync<List<ConfigurationGroupModel>>("api/configurationgroups");

    public Task<ConfigurationGroupModel> SaveGroupAsync(ConfigurationGroupModel group) => group.Id == Guid.Empty
        ? PostAsync<ConfigurationGroupModel>("api/configurationgroups", group)
        : PutAsync<ConfigurationGroupModel>($"api/configurationgroups/{group.Id}", group);

    public Task DeleteGroupAsync(Guid id) => DeleteAsync($"api/configurationgroups/{id}");

    public async Task<List<ConfigurationEntryModel>> GetListAsync(Guid groupId)
    {
        var list = await GetAsync<List<ConfigurationEntryModel>>($"api/configurationgroups/{groupId}/entries");
        return list;
    }

    public async Task<ConfigurationEntryModel> GetByIdAsync(Guid groupId, Guid id)
    {
        var entry = await GetAsync<ConfigurationEntryModel>($"api/configurationgroups/{groupId}/entries/{id}");
        return entry;
    }

    public async Task<ConfigurationEntryModel> CreateAsync(ConfigurationEntryModel entry)
    {
        var createdEntry = await PostAsync<ConfigurationEntryModel>($"api/configurationgroups/{entry.GroupId}/entries", entry);
        return createdEntry;
    }

    public async Task<ConfigurationEntryModel> UpdateAsync(ConfigurationEntryModel entry)
    {
        var updatedEntry = await PutAsync<ConfigurationEntryModel>($"api/configurationgroups/{entry.GroupId}/entries/{entry.Id}", entry);
        return updatedEntry;
    }

    public async Task DeleteAsync(Guid groupId, Guid id)
    {
        await DeleteAsync($"api/configurationgroups/{groupId}/entries/{id}");
    }

    public async Task<List<FileEntryAuditLogModel>> GetAuditLogsAsync(Guid groupId, Guid id)
    {
        var auditLogs = await GetAsync<List<FileEntryAuditLogModel>>($"api/configurationgroups/{groupId}/entries/{id}/AuditLogs");
        return auditLogs;
    }

    public async Task<int> ImportAsync(IBrowserFile file, Guid groupId)
    {
        var records = await UploadAsync<List<ConfigurationEntryModel>>($"api/configurationgroups/{groupId}/entries/importexcel", file);
        return records.Count;
    }

    public string GetExportExcelUrl(Guid groupId)
    {
        return $"{_httpClient.BaseAddress.AbsoluteUri.Trim('/')}/api/configurationgroups/{groupId}/entries/ExportAsExcel";
    }
}
