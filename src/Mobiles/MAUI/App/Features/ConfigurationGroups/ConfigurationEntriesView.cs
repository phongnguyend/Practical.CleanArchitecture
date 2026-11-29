using ClassifiedAds.Mobile.Core.Models;
using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.ConfigurationGroups;

public sealed class ConfigurationEntriesView : ContentView
{
    private readonly AppServices services;

    public ConfigurationEntriesView(AppServices services)
    {
        this.services = services;
        ShowGroups();
    }

    private void ShowGroups() => Content = new ConfigurationGroupsView(services, group => Content = new ConfigurationEntryListView(services, group, ShowGroups));
}

internal sealed class ConfigurationGroupsView : RecordPage<ConfigurationGroup>
{
    private readonly Action<ConfigurationGroup> open;

    public ConfigurationGroupsView(AppServices services, Action<ConfigurationGroup> open) : base(services, "Configuration Groups", "configurationgroups", "Add group")
    {
        this.open = open;
    }

    protected override View Form(ConfigurationGroup value, Action changed)
    {
        var form = Ui.Stack();
        Ui.Field(form, "Group name", value.Name, text =>
        {
            value.Name = text;
            changed();
        });
        return form;
    }

    protected override string Subtitle(ConfigurationGroup value) => "";

    protected override View Details(ConfigurationGroup value) => Ui.Text(value.Name);

    protected override View? PrimaryAction(ConfigurationGroup value) => Ui.Button("View entries", "view", () =>
    {
        open(value);
        return Task.CompletedTask;
    });
}

internal sealed class ConfigurationEntryListView : RecordPage<ConfigurationEntry>
{
    private readonly string groupId;

    public ConfigurationEntryListView(AppServices services, ConfigurationGroup group, Action back) : base(services, "Configuration Entries (" + group.Name + ")", $"configurationgroups/{group.Id}/entries")
    {
        groupId = group.Id;
        Leading.Add(Ui.Button("Back to groups", "back", () =>
        {
            back();
            return Task.CompletedTask;
        }));
        Toolbar.Add(Ui.Actions(Ui.Button("Import Excel", "upload", () => Import($"configurationgroups/{groupId}/entries/ImportExcel", "Import Excel")), Ui.Button("Export Excel", "download", () => services.Download($"configurationgroups/{groupId}/entries/ExportAsExcel", "ConfigurationEntries.xlsx"))));
    }

    protected override Task<List<ConfigurationEntry>> ListRecords() => Services.Api.Get<List<ConfigurationEntry>>($"configurationgroups/{groupId}/entries");

    protected override Task Save(ConfigurationEntry value)
    {
        value.GroupId = groupId;
        return base.Save(value);
    }

    protected override View Form(ConfigurationEntry value, Action changed)
    {
        var form = Ui.Stack();
        Ui.Field(form, "Key", value.Key, text =>
        {
            value.Key = text;
            changed();
        });
        var entry = Ui.Field(form, "Value", value.Value, text =>
        {
            value.Value = text;
            changed();
        }, value.IsSensitive);
        Ui.Field(form, "Description", value.Description, text =>
        {
            value.Description = text;
            changed();
        });
        Ui.Toggle(form, "Sensitive", value.IsSensitive, v =>
        {
            value.IsSensitive = v;
            entry.IsPassword = v;
            changed();
        });
        return form;
    }

    protected override string Subtitle(ConfigurationEntry value) => (value.IsSensitive ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : value.Value) + "\n" + value.Description;
    protected override View Details(ConfigurationEntry value) => Ui.Stack(Ui.Text(value.Key, true), Ui.Text("Value: " + (value.IsSensitive ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : value.Value)), Ui.Text(value.Description), Ui.Text("Sensitive: " + value.IsSensitive), Ui.Text("Updated: " + value.UpdatedDateTime));
}
