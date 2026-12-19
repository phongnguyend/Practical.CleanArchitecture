using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Admin;

internal sealed class ContactsPlayground : Grid
{
    public ContactsPlayground(Button back)
    {
        RowSpacing = 12;
        RowDefinitions.Add(new RowDefinition(GridLength.Auto));
        RowDefinitions.Add(new RowDefinition(GridLength.Star));

        var body = new ContactsBody();
        var refresh = Ui.Button("Refresh", "refresh", () =>
        {
            body.Contacts?.Reload();
            return Task.CompletedTask;
        });
        var create = Ui.FloatingCreateButton("Add contact", "add", () =>
        {
            body.Contacts?.AddContact();
            return Task.CompletedTask;
        });
        create.IsVisible = false;
        body.AvailabilityChanged = available =>
        {
            create.IsVisible = available;
            create.IsEnabled = available;
        };
        this.Add(Ui.ScreenHeader("Contacts", back, refresh));
        this.Add(body, 0, 1);
        this.Add(create, 0, 1);
    }
}

internal sealed class ContactsBody : View
{
    internal ContactsHandler? Contacts => Handler as ContactsHandler;

    internal Action<bool>? AvailabilityChanged { get; set; }
}
