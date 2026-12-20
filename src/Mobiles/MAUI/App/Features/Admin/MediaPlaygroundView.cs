using ClassifiedAds.Mobile.Shared;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace ClassifiedAds.Mobile.Features.Admin;

public sealed class MediaPlaygroundView : ContentView
{
    private readonly VerticalStackLayout _menu = Ui.Stack();
    private readonly Signature _signature = new();
    private int _request;

    public MediaPlaygroundView(Button back)
    {
        Content = Ui.Stack(Ui.ScreenHeader("Media", back), _menu);
        Unloaded += (_, _) =>
        {
            _request++;
            Execute("reset");
        };
        Render("idle");
    }

    private void Render(string state)
    {
        _menu.Clear();
        switch (state)
        {
            case "idle":
                _menu.Add(Ui.Text("Capture and preview on this device. Choose what to share."));
                _menu.Add(Pair(Tile("Take picture", "photo", () => Run("photo")), Tile("Record voice", "voice", () => Run("voice"))));
                _menu.Add(Pair(Tile("Record video", "video", () => Run("video")), Tile("Record screen", "share_screen", () => Run("screen"))));
                _menu.Add(Pair(Tile("Scan QR", "qr", () => Run("qr")), Tile("Draw signature", "edit", () =>
                {
                    _signature.Lines.Clear();
                    Render("signature");
                    return Task.CompletedTask;
                })));
                break;
            case "signature":
                Pad();
                break;
            case "ready":
                _menu.Add(Ui.Text("Capture ready"));
                Action("Preview", "image", "preview");
                Action("Share", "upload", "share");
                break;
            case "recording":
                _menu.Add(Ui.Text("Recording locally"));
                Action("Stop recording", "voice", "stop");
                break;
            case "waiting":
                _menu.Add(Ui.Text("Waiting for capture..."));
                break;
            default:
                _menu.Add(Ui.Text(state[(state.IndexOf(':') + 1)..]));
                break;
        }

        if (state != "idle" && state != "recording")
        {
            Action("Back to Media", "back", "reset");
        }
    }

    private static Grid Pair(Button left, Button right)
    {
        var row = new Grid
        {
            ColumnDefinitions = new ColumnDefinitionCollection(new ColumnDefinition(GridLength.Star), new ColumnDefinition(GridLength.Star)),
            ColumnSpacing = 12
        };
        row.Add(left);
        row.Add(right, 1);
        return row;
    }

    private static Button Tile(string title, string icon, Func<Task> action)
    {
        var button = Ui.Button(title, icon, action);
        button.MinimumHeightRequest = 100;
        button.CornerRadius = 16;
        button.ContentLayout = new Button.ButtonContentLayout(Button.ButtonContentLayout.ImagePosition.Top, 10);
        button.BackgroundColor = Color.FromArgb("#eef2ff");
        button.BorderColor = Color.FromArgb("#c7d2fe");
        return button;
    }

    private void Action(string title, string icon, string command)
    {
        _menu.Add(Ui.Button(title, icon, () => Run(command)));
    }

    private async Task Run(string command)
    {
        var request = ++_request;
        var state = Execute(command);
        Render(state);
        while (state is "waiting" or "recording")
        {
            await Task.Delay(400);
            if (request != _request)
            {
                return;
            }

            var next = Execute("status");
            if (next != state)
            {
                state = next;
                Render(state);
            }
        }
    }

    private void Pad()
    {
        _menu.Add(Ui.Text("Sign inside the box with your finger."));
        var pad = new GraphicsView { Drawable = _signature, BackgroundColor = Colors.White, HeightRequest = 175 };
        pad.SizeChanged += (_, _) => pad.HeightRequest = pad.Width / 2;
        var lines = _signature.Lines;
        void AddPoint(PointF point)
        {
            if (lines.Count > 0 && pad.Width > 0 && pad.Height > 0)
            {
                lines[^1].Add([point.X / pad.Width, point.Y / pad.Height]);
                pad.Invalidate();
            }
        }

        pad.StartInteraction += (_, args) =>
        {
            lines.Add([]);
            AddPoint(args.Touches[0]);
        };
        pad.DragInteraction += (_, args) => AddPoint(args.Touches[0]);
        _menu.Add(new Border { Content = pad, Stroke = Color.FromArgb("#cbd5e1") });
        var undo = AdminView.MenuButton("Undo", "back", () =>
        {
            if (lines.Count > 0)
            {
                lines.RemoveAt(lines.Count - 1);
                pad.Invalidate();
            }
        });
        var clear = AdminView.MenuButton("Clear", "close", () =>
        {
            lines.Clear();
            pad.Invalidate();
        });
        _menu.Add(Pair(undo, clear));
        _menu.Add(Ui.Button("Preview", "image", () => lines.Count > 0
            ? Run("signature:" + JsonSerializer.Serialize(lines))
            : Task.CompletedTask));
    }

    private sealed class Signature : IDrawable
    {
        public List<List<double[]>> Lines { get; } = [];

        public void Draw(ICanvas canvas, RectF dirtyRect)
        {
            canvas.StrokeColor = Color.FromArgb("#162951");
            canvas.StrokeSize = 2;
            foreach (var line in Lines)
            {
                for (var i = 1; i < line.Count; i++)
                {
                    canvas.DrawLine((float)line[i - 1][0] * dirtyRect.Width, (float)line[i - 1][1] * dirtyRect.Height,
                        (float)line[i][0] * dirtyRect.Width, (float)line[i][1] * dirtyRect.Height);
                }
            }
        }
    }

#if IOS
    [DllImport("__Internal", EntryPoint = "ClassifiedAdsMedia")]
    private static extern string Execute(string command);
#else
    private static string Execute(string command)
    {
        var activity = Platform.CurrentActivity ?? throw new InvalidOperationException();
        return Com.Classifiedads.Media.MediaActivity.Execute(activity, command)!;
    }
#endif
}
