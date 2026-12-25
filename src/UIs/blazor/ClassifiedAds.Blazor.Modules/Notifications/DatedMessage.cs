using Microsoft.JSInterop;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;

namespace ClassifiedAds.Blazor.Modules.Notifications;

internal sealed record DatedMessage(JsonElement Item, string Day, string Time, string Label)
{
    public static async Task<DatedMessage[]> FormatAsync(IJSRuntime js, JsonElement items)
    {
        if (items.GetArrayLength() == 0)
        {
            return [];
        }

        await using var module = await js.InvokeAsync<IJSObjectReference>("import", "./_content/ClassifiedAds.Blazor.Modules/messageDates.js");
        var timestamps = items.EnumerateArray().Select(item => item.GetProperty("createdAt").GetString()).ToArray();
        var labels = await module.InvokeAsync<string[][]>("messageDates", (object)timestamps);
        return items.EnumerateArray().Select((item, index) => new DatedMessage(item, labels[index][0], labels[index][1], labels[index][2])).ToArray();
    }
}
