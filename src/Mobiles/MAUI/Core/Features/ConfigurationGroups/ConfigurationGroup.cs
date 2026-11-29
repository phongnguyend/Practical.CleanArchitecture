namespace ClassifiedAds.Mobile.Core.Models;

public sealed class ConfigurationGroup : Record
{
    public string Name { get; set; } = "";

    public override string Title => Name;

    public override object Payload() => new { Name = Name.Trim() };

    public override string? Validate() => Required(Name, "Group name") ?? (Name.Trim().Length > 200 ? "Group name must be at most 200 characters." : null);
}
