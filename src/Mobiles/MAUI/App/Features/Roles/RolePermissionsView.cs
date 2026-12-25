using ClassifiedAds.Mobile.Shared;

namespace ClassifiedAds.Mobile.Features.Roles;

public sealed class RolePermissionsView : ContentView
{
    private sealed record Item(string Key, string Label);

    private sealed record Group(string Name, Item[] Permissions);

    private sealed record Grants(Group[] Groups, string[] Permissions);

    private readonly VerticalStackLayout _fields = Ui.Stack();
    private readonly Label _count = Ui.Text("");
    private readonly Label _message = Ui.Text("");
    private readonly Entry _filter = new() { Placeholder = "Filter permissions", IsVisible = false };
    private readonly Button _discard;
    private readonly Button _save;
    private Group[] _groups = [];
    private readonly Button _load;
    private readonly HashSet<string> _selected = [];
    private readonly AppServices _services;
    private readonly string _path;
    private string[] _original = [];
    private bool _updating;

    public RolePermissionsView(AppServices services, string roleId)
    {
        _services = services;
        _path = $"roles/{roleId}/permissions";
        _load = Ui.Button("Manage permissions", "roles", () => Request(false));
        _save = Ui.Button("Save permissions", "save", () => Request(true));
        _filter.TextChanged += (_, _) => RenderGroups();
        _discard = Ui.Button("Discard changes", "back", () =>
        {
            _selected.Clear();
            _selected.UnionWith(_original);
            RenderGroups();
            UpdateSelection();
            return Task.CompletedTask;
        });
        _discard.IsVisible = false;
        _save.IsVisible = false;
        _count.IsVisible = false;
        Content = Ui.Stack(new BoxView { HeightRequest = 1, Color = Colors.LightGray },
            Ui.Text("Permissions", true), _load, _filter, _fields, _count, _discard, _save, _message);
    }

    private async Task Request(bool save)
    {
        IsEnabled = false;
        _message.Text = "Please wait...";
        try
        {
            if (save)
            {
                var permissions = _selected.ToArray();
                await _services.Api.Write(_path, HttpMethod.Put, new { permissions, expectedPermissions = _original });
                _original = permissions;
                UpdateSelection();
                _message.Text = "Permissions saved.";
            }
            else
            {
                var data = await _services.Api.Get<Grants>(_path);
                _original = data.Permissions;
                _selected.Clear();
                _selected.UnionWith(_original);
                _groups = data.Groups;
                _filter.IsVisible = true;
                RenderGroups();

                _load.Text = "Reload permissions";
                SemanticProperties.SetDescription(_load, _load.Text);
                _load.ImageSource = "action_refresh.png";
                _count.IsVisible = _save.IsVisible = true;
                UpdateSelection();
            }
        }
        catch (Exception)
        {
            _message.Text = "Check your access and reload permissions before trying again.";
        }
        finally
        {
            IsEnabled = true;
        }
    }

    private void RenderGroups()
    {
        _fields.Clear();
        var query = _filter.Text?.Trim() ?? "";
        foreach (var group in _groups)
        {
            var matches = group.Permissions.Where(item =>
                $"{group.Name} {item.Label}".Contains(query, StringComparison.OrdinalIgnoreCase)).ToArray();
            if (matches.Length > 0)
            {
                AddGroup(group, matches);
            }
        }

        if (_fields.Count == 0)
        {
            _fields.Add(Ui.Text("No matching permissions."));
        }
    }

    private void AddGroup(Group group, Item[] matches)
    {
        string Heading() => $"{group.Name}   {group.Permissions.Count(item => _selected.Contains(item.Key))} / {group.Permissions.Length}";
        var heading = Ui.Text(Heading(), true);
        _fields.Add(heading);
        var label = matches.Length == group.Permissions.Length ? "Select all" : "Select matches";
        var options = new Dictionary<string, Switch>();
        var all = Ui.Toggle(_fields, label, matches.All(item => _selected.Contains(item.Key)), enabled =>
        {
            if (_updating)
            {
                return;
            }

            foreach (var option in options.Values)
            {
                option.IsToggled = enabled;
            }
        });

        foreach (var item in matches)
        {
            options[item.Key] = Ui.Toggle(_fields, item.Label, _selected.Contains(item.Key), enabled =>
            {
                if (enabled)
                {
                    _selected.Add(item.Key);
                }
                else
                {
                    _selected.Remove(item.Key);
                }

                _updating = true;
                heading.Text = Heading();
                all.IsToggled = matches.All(p => _selected.Contains(p.Key));
                _updating = false;
                UpdateSelection();
            });
        }
    }

    private void UpdateSelection()
    {
        _count.Text = $"{_selected.Count} selected";
        var dirty = !_selected.SetEquals(_original);
        _save.IsEnabled = dirty;
        _load.IsEnabled = !dirty;
        _discard.IsVisible = dirty;
        _message.Text = "";
    }
}
