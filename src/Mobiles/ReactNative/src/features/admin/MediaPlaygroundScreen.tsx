import { useCallback, useEffect, useRef, useState } from "react";
import { requireNativeModule } from "expo";
import { ScreenHeader } from "../../shared/ui/ScreenHeader";
import { Button, useStyles } from "../../shared/ui/ui";
import { actionIcons } from "../../shared/ui/action-icons";
import { Image, Pressable, Text, View } from "react-native";

async function execute(tool: string): Promise<string> {
  const media = requireNativeModule<{ open(tool: string): Promise<string> }>("PhoneMedia");
  return media.open(tool);
}

export default function MediaPlaygroundScreen() {
  const s = useStyles();
  const [size, setSize] = useState(1);
  const [state, setState] = useState("idle");
  const [lines, setLines] = useState<number[][][]>([]);
  const request = useRef(0);

  const run = useCallback(async (command: string) => {
    const id = ++request.current;
    try {
      const result = await execute(command);
      if (id === request.current) {
        setState(result);
      }
    } catch {
      if (id === request.current) {
        setState("error:Media unavailable. Please check permissions.");
      }
    }
  }, []);

  useEffect(() => {
    if (state === "recording" || state === "waiting") {
      const poll = setInterval(() => void run("status"), 500);
      return () => clearInterval(poll);
    }
  }, [state, run]);

  useEffect(() => {
    const counter = request;
    return () => {
      counter.current++;
      void execute("reset").catch(() => undefined);
    };
  }, []);

  function draw(point: number[], start: boolean) {
    setLines(old => start ? [...old, [point]] : [...old.slice(0, -1), [...(old[old.length - 1] ?? []), point]]);
  }
  const label = (value: string) => <Text selectable style={s.text}>{value}</Text>;

  function pad() {
    return (
      <View
        style={{ aspectRatio: 2, width: "100%", backgroundColor: "white", overflow: "hidden", borderRadius: 12 }}
        onLayout={event => {
          setSize(event.nativeEvent.layout.width);
        }}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: e }) => draw([e.locationX / size, 2 * e.locationY / size], true)}
        onResponderMove={({ nativeEvent: e }) => draw([e.locationX / size, 2 * e.locationY / size], false)}
      >
        {lines.map((line, i) => line.map(([x, y], j) => {
          const [a, b] = line[Math.max(0, j - 1)];
          const dx = x - a;
          const dy = (y - b) / 2;
          const length = Math.hypot(dx, dy);
          return (
            <View key={i + "-" + j} pointerEvents="none" style={{
              position: "absolute", backgroundColor: "#162951", height: 2, borderRadius: 1,
              left: (x + a - length) * size / 2,
              top: (y + b) * size / 4,
              width: length * size + 2,
              transform: [{ rotate: Math.atan2(dy, dx) + "rad" }],
            }} />
          );
        }))}
      </View>
    );
  }

  return (
    <>
      <ScreenHeader title="Media" />
      {state === "idle" ? (
        <>
          {label("Capture and preview on this device. Choose what to share.")}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {([
              ["Take picture", "photo"], ["Record voice", "voice"],
              ["Record video", "video"], ["Record screen", "screen"],
              ["Scan QR", "qr"], ["Draw signature", "signature"],
            ] as const).map(([title, command]) => (
              <Pressable key={command} accessibilityRole="button" accessibilityLabel={title}
                style={({ pressed }) => ({
                  flexBasis: "45%", flexGrow: 1, alignItems: "center", justifyContent: "center",
                  minHeight: 100, padding: 10, gap: 10, borderRadius: 16, borderWidth: 1,
                  borderColor: "#818cf866", backgroundColor: pressed ? "#818cf84d" : "#818cf81a",
                })}
                onPress={() => {
                  if (command === "signature") {
                    setLines([]);
                    setState(command);
                  } else {
                    void run(command);
                  }
                }}>
                <Image source={actionIcons[title]} accessible={false} style={{ width: 26, height: 26, tintColor: s.secondaryButtonText.color }} />
                <Text style={[s.secondaryButtonText, { textAlign: "center" }]}>{title}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : state === "signature" ? (
        <>
          {label("Sign inside the box with your finger.")}
          {pad()}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}><Button title="Undo" onPress={() => setLines(lines.slice(0, -1))} /></View>
            <View style={{ flex: 1 }}><Button title="Clear" onPress={() => setLines([])} /></View>
          </View>
          <Button title="Preview" onPress={() => {
            if (lines.length) {
              void run("signature:" + JSON.stringify(lines));
            }
          }} />
        </>
      ) : state === "recording" ? (
        <>
          {label("Recording locally")}
          <Button title="Stop recording" onPress={() => void run("stop")} />
        </>
      ) : state === "ready" ? (
        <>
          {label("Capture ready")}
          <Button title="Preview" onPress={() => void run("preview")} />
          <Button title="Share" onPress={() => void run("share")} />
        </>
      ) : label(state === "waiting" ? "Waiting for capture..." : state.slice(state.indexOf(":") + 1))}
      {state !== "idle" && state !== "recording" && <Button title="Back to Media" onPress={() => void run("reset")} />}
    </>
  );
}
