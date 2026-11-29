using ClassifiedAds.Blazor.Modules.ConfigurationGroups.Components;
using ClassifiedAds.Blazor.Modules.ConfigurationGroups.Models;
using ClassifiedAds.Blazor.Modules.ConfigurationGroups.Services;
using ClassifiedAds.Blazor.Modules.Core.Components;
using Microsoft.AspNetCore.Components;
using Microsoft.Extensions.Logging;
using Microsoft.JSInterop;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.ConfigurationGroups.Pages;

public partial class List
{
    private Guid GroupId;
    private string GroupName;

    private async Task GroupChanged(Guid id)
    {
        GroupId = id;
        ConfigurationEntries = id == Guid.Empty ? new() : await ConfigurationGroupService.GetListAsync(id);
        GroupName = (await ConfigurationGroupService.GetGroupsAsync()).FirstOrDefault(group => group.Id == id)?.Name;
    }

    private FileImportDialog ImportDialog;
    private string ImportMessage;

    private void OpenImport()
    {
        ImportMessage = null;
        ImportDialog.Show();
    }

    private void Imported(int count)
    {
        ImportMessage = $"File processed: {count} records read.";
    }

    protected bool IsLoaded { get; set; }

    [Inject]
    public IJSRuntime JSRuntime { get; set; }

    [Inject]
    public ILogger<List> Logger { get; set; }

    [Inject]
    public ConfigurationGroupService ConfigurationGroupService { get; set; }

    protected AddEditDialog AddEditDialog { get; set; }

    protected ConfirmDialog DeleteDialog { get; set; }

    public List<ConfigurationEntryModel> ConfigurationEntries { get; set; } = new List<ConfigurationEntryModel>();

    public ConfigurationEntryModel DeletingConfigurationEntry { get; private set; }

    protected void AddSetting()
    {
        AddEditDialog.Show(new ConfigurationEntryModel { GroupId = GroupId });
    }

    protected void EditSetting(ConfigurationEntryModel model)
    {
        AddEditDialog.Show(new ConfigurationEntryModel
        {
            Id = model.Id,
            GroupId = model.GroupId,
            Key = model.Key,
            Value = model.IsSensitive ? string.Empty : model.Value,
            Description = model.Description,
            IsSensitive = model.IsSensitive,
        });
    }

    protected void DeleteSetting(ConfigurationEntryModel model)
    {
        DeletingConfigurationEntry = model;
        DeleteDialog.Show();
    }

    protected override Task OnInitializedAsync()
    {
        IsLoaded = true;
        return Task.CompletedTask;
    }

    public async void ConfirmedDeleteSetting()
    {
        Logger.LogWarning($"Deleting Entry: {DeletingConfigurationEntry.Id}");

        await ConfigurationGroupService.DeleteAsync(GroupId, DeletingConfigurationEntry.Id);
        DeleteDialog.Close();

        Logger.LogWarning($"Deleted Entry: {DeletingConfigurationEntry.Id}");

        ConfigurationEntries = await ConfigurationGroupService.GetListAsync(GroupId);
        StateHasChanged();
    }

    public async void ConfirmedAddEdit(ConfigurationEntryModel model)
    {
        model.GroupId = GroupId;
        await (model.Id == Guid.Empty
            ? ConfigurationGroupService.CreateAsync(model)
            : ConfigurationGroupService.UpdateAsync(model));
        AddEditDialog.Close();
        ConfigurationEntries = await ConfigurationGroupService.GetListAsync(GroupId);
        StateHasChanged();
    }

    protected async Task ExportAsExcel()
    {
        var token = await ConfigurationGroupService.GetAccessToken();
        await JSRuntime.InvokeVoidAsync("interop.downloadFile", ConfigurationGroupService.GetExportExcelUrl(GroupId), token, "Settings.xlsx");
    }
}
