using System.Text.Json.Nodes;
using Xunit;

namespace ClassifiedAds.EndToEndTests.Features;

public sealed class ConfigurationGroupsTests : TestBase
{
    [UiTheory]
    [Apps]
    public Task RequiredFieldAndKeyboardDismissal(string app) => Run(app, s => Checks.RequiredModal(s, "Configuration Groups", "Add", "Key"));

    [UiTheory]
    [Apps]
    public Task ExcelValidationAndCancel(string app) => Run(app, s => Checks.ImportValidation(s, "Configuration Groups", "Import Excel"));

    [UiTheory]
    [Apps]
    public Task ExcelDownload(string app) => Run(app, async s =>
    {
        await s.Open("Configuration Groups");
        await s.Click("View entries", Selectors.Row("Default"));
        Checks.Download(await s.Download("Export as Excel"), ".xlsx");
    });

    [UiTheory]
    [Apps]
    public Task ExcelImportResets(string app) => Run(app, async s =>
    {
        await s.Open("Configuration Groups");
        await s.Click("View entries", Selectors.Row("Default"));
        var file = await s.Download("Export as Excel");
        Checks.Download(file, ".xlsx");
        await Checks.ImportAndReset(s, "Import Excel", file);
    });

    [UiTheory("E2E_ALLOW_WRITES")]
    [Apps]
    public Task CrudMasksSensitiveValues(string app) => Run(app, async s =>
    {
        var response = await s.Api("configurationgroups");
        Assert.InRange(response["status"]!.GetValue<int>(), 200, 299);
        var groups = JsonNode.Parse(response["text"]!.GetValue<string>())!.AsArray();
        var group = groups.Single(value => value!["name"]!.GetValue<string>() == "Default")!;
        var entries = $"configurationgroups/{group["id"]!.GetValue<string>()}/entries";
        s.Own(entries);
        var key = s.Prefix + "-setting";
        await s.Open("Configuration Groups");
        await s.Click("View entries", Selectors.Row("Default"));
        await s.Click("Add");
        await s.Fill("Key", key, Selectors.Dialog);
        await s.Fill("Value", "fixture-secret", Selectors.Dialog);
        await s.Fill("Description", "E2E configuration", Selectors.Dialog);
        await s.Browser.Check(Selectors.Field("Sensitive", Selectors.Dialog), true);
        await s.Response(entries, "POST", () => s.Click("Save", Selectors.Dialog));
        var row = await s.Find(entries, key);
        await s.Browser.Hidden(Selectors.Dialog);
        await s.Browser.Contains(Selectors.Row(key), "******");
        Assert.DoesNotContain("fixture-secret", await s.Browser.Text(Selectors.Row(key)));
        await s.Click("Edit", Selectors.Row(key));
        await s.Browser.Check(Selectors.Field("Sensitive", Selectors.Dialog), false);
        await s.Fill("Value", "fixture-public", Selectors.Dialog);
        await s.Response(entries + "/" + row["id"]!.GetValue<string>(), "PUT", () => s.Click("Save", Selectors.Dialog));
        await s.Browser.Contains(Selectors.Row(key), "fixture-public");
        await s.Delete(key, entries, row["id"]!.GetValue<string>());
    });
}
