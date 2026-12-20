import { useRef, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { actionIcons } from "../../shared/ui/action-icons";
import config from "../../../map-providers.json";
import { useStyles } from "../../shared/ui/ui";

const providers = [
  { name: "OpenStreetMap", url: "" },
  { name: "Google Maps", url: config.googleMapsUrl },
  { name: "Azure Maps", url: config.azureMapsUrl },
].filter(({ url }, index) => index === 0 || /^https:\/\/[^/]+/.test(url));

function touches(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  return {
    x: b ? (a.locationX + b.locationX) / 2 : a.locationX,
    y: b ? (a.locationY + b.locationY) / 2 : a.locationY,
    distance: b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
  };
}

const identity = { dx: 0, dy: 0, scale: 1 };

function Control({ title, onPress, disabled, active, label = title }: {
  label?: string;
  title: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active, disabled }}
      disabled={disabled} onPress={onPress} style={[styles.control, active && styles.active, disabled && styles.disabled]}>
      {label === "Find my location" ? (
        <Image source={actionIcons["Find my location"]} style={{ width: 20, height: 20, tintColor: "#172554" }} />
      ) : (
        <Text style={[styles.controlText, title.length === 1 && styles.symbol, active && styles.selected]}>{title}</Text>
      )}
    </Pressable>
  );
}

export default function LocationMap({ point, onLocate, onOpen }: { point: string; onLocate: () => void; onOpen: () => void }) {
  const s = useStyles();
  const [lat, lon] = point.split(",").map(Number);
  const origin = {
    x: (lon + 180) / 360,
    y: (1 - Math.asinh(Math.tan(Math.max(-85.051128, Math.min(85.051128, lat)) * Math.PI / 180)) / Math.PI) / 2,
  };
  const [{ x, y }, setCenter] = useState(origin);
  const [choosing, setChoosing] = useState(false);
  const [zoom, setZoom] = useState(15);
  const [provider, setProvider] = useState(providers[0]);
  const [full, setFull] = useState(false);
  const [{ width, height }, setSize] = useState({ width: 0, height: 256 });
  const [attempt, setAttempt] = useState(0);
  const gesture = useRef<ReturnType<typeof touches> | null>(null);
  const [preview, setPreview] = useState(identity);
  const last = useRef(identity);
  const world = 256 * 2 ** zoom;
  const offset = origin.x - x;
  const markerX = (offset - Math.round(offset)) * world;
  const markerY = (origin.y - y) * world;

  function move(event: GestureResponderEvent) {
    const current = touches(event);
    const start = gesture.current;
    if (!start || (!start.distance && current.distance)) {
      gesture.current = current;
      return;
    }
    if (start.distance && !current.distance) {
      return;
    }
    const scale = start.distance ? Math.max(0.25, Math.min(4, current.distance / start.distance)) : 1;
    last.current = { dx: current.x - start.x, dy: current.y - start.y, scale };
    setPreview(last.current);
  }

  function finish(cancelled: boolean) {
    const start = gesture.current;
    const { dx, dy, scale } = last.current;
    if (!cancelled && start && (Math.hypot(dx, dy) > 4 || scale !== 1)) {
      const next = Math.max(3, Math.min(19, zoom + Math.round(Math.log2(scale))));
      const ratio = 2 ** (zoom - next);
      setCenter({
        x: (x + ((start.x - width / 2) * (1 - ratio) - dx * ratio) / world + 1) % 1,
        y: Math.max(0, Math.min(1, y + ((start.y - height / 2) * (1 - ratio) - dy * ratio) / world)),
      });
      setZoom(next);
    }
    gesture.current = null;
    last.current = identity;
    setPreview(identity);
  }

  const [failure, setFailure] = useState("");
  const count = 2 ** zoom;
  const longitude = (x * 360 - 180).toFixed(6);
  const latitude = (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI).toFixed(6);
  const frame = [provider.name, x, y, width, height, zoom, attempt].join(":");
  const images = [];
  if (width && !provider.url) {
    const left = Math.round(x * count * 256 - width / 2);
    const top = Math.round(y * count * 256 - height / 2);
    for (let i = Math.floor(left / 256); i * 256 < left + width; i++) {
      for (let j = Math.max(0, Math.floor(top / 256)); j < count && j * 256 < top + height; j++) {
        const uri = "https://tile.openstreetmap.org/" + zoom + "/" + ((i + count) % count) + "/" + j + ".png";
        images.push({ uri, left: i * 256 - left, top: j * 256 - top, width: 256, height: 256 });
      }
    }
  } else if (width) {
    const levels = Math.max(0, Math.ceil(Math.log2(Math.max(width, height) / 640)));
    const size = Math.ceil(width / 2 ** levels) + "x" + Math.ceil(height / 2 ** levels);
    const query = provider.name === "Google Maps"
      ? "center=" + latitude + "," + longitude + "&zoom=" + (zoom - levels) + "&size=" + size + "&scale=2"
      : "api-version=2024-04-01&tilesetId=microsoft.base.road&center=" + longitude + "," + latitude
        + "&zoom=" + (zoom - 1) + "&width=" + width + "&height=" + height;
    const uri = provider.url + (provider.url.includes("?") ? "&" : "?") + query;
    images.push({ uri, left: 0, top: 0, width, height });
  }
  const panel = (
    <View style={[styles.panel, full && styles.fill]}>
      <View style={[styles.map, full ? styles.fill : styles.inline]}>
        <View accessible accessibilityLabel="Location map" style={StyleSheet.absoluteFill}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
          onStartShouldSetResponder={() => true}
          onResponderGrant={event => {
            gesture.current = touches(event);
            return true;
          }}
          onResponderMove={move}
          onResponderTerminationRequest={() => false}
          onResponderRelease={() => finish(false)}
          onResponderTerminate={() => finish(true)}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [
            { translateX: preview.dx }, { translateY: preview.dy }, { scale: preview.scale },
          ] }]}>
            {images.map(({ uri, ...style }) => (
              <Image key={attempt + uri} style={[styles.image, style]}
                source={{ uri, headers: { "User-Agent": "ClassifiedAds-ReactNative/1.0" } }}
                onError={() => setFailure(frame)} resizeMode="stretch" />
            ))}
            {Math.abs(markerX) < width / 2 + 10 && Math.abs(markerY) < height / 2 + 10 &&
              <View style={[styles.pin, { left: width / 2 + markerX - 9, top: height / 2 + markerY - 9 }]} />}
          </View>
        </View>
        {providers.length > 1 && (
          <View style={styles.provider}>
            <Control title={provider.name + " ▾"} label="Map provider"
              onPress={() => setChoosing(!choosing)} />
            {choosing && providers.filter(item => item !== provider).map(item =>
              <Control key={item.name} title={item.name} onPress={() => {
                setProvider(item);
                setChoosing(false);
              }} />)}
          </View>
        )}
        <View style={styles.expand}>
          <Control title={full ? "↙" : "↗"} label={full ? "Restore map" : "Maximize map"} onPress={() => setFull(!full)} />
        </View>
        <View style={styles.tools}>
          <Control title="+" label="Zoom in" disabled={zoom >= 19} onPress={() => setZoom(zoom + 1)} />
          <Control title="−" label="Zoom out" disabled={zoom <= 3} onPress={() => setZoom(zoom - 1)} />
          <Control title="◎" label="Recenter" onPress={() => {
            setCenter(origin);
            setZoom(15);
          }} />
        </View>
        <View style={styles.actions}>
          <Text style={styles.level}>Zoom {zoom}</Text>
          <View style={styles.row}>
            <Control title="Find my location" onPress={onLocate} />
            <Control title="Open in Maps" active onPress={onOpen} />
          </View>
        </View>
      </View>
      {!provider.url && <Text style={s.muted}>{"\u00a9 OpenStreetMap contributors - openstreetmap.org/copyright"}</Text>}
      {failure === frame && <View style={styles.row}>
        <Text style={s.text}>Map unavailable. Check your connection.</Text>
        <Control title="Retry map" onPress={() => setAttempt(value => value + 1)} />
      </View>}
      <Text style={s.text}>Center: {latitude}, {longitude}</Text>
    </View>
  );
  if (!full) {
    return panel;
  }
  return (
    <Modal visible onRequestClose={() => setFull(false)}>
      <SafeAreaView style={s.screen}>
        <View style={styles.fullPanel}>{panel}</View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8 },
  fullPanel: { flex: 1, padding: 12 },
  fill: { flex: 1 },
  inline: { maxWidth: 480, height: 320 },
  row: { alignItems: "center", justifyContent: "space-between", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  provider: { position: "absolute", left: 10, top: 10, gap: 4, zIndex: 1 },
  expand: { position: "absolute", right: 10, top: 10 },
  tools: { position: "absolute", right: 10, bottom: 10, gap: 6 },
  actions: { position: "absolute", left: 10, bottom: 10, right: 64, alignItems: "flex-start", gap: 6 },
  level: { backgroundColor: "white", fontSize: 12, color: "#172554", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, fontWeight: "600", elevation: 3 },
  symbol: { fontSize: 22 },
  controlText: { fontSize: 14, fontWeight: "600", color: "#172554" },
  control: { backgroundColor: "white", elevation: 3, minHeight: 44, minWidth: 44, paddingHorizontal: 10, justifyContent: "center", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: "#dce3ed" },
  active: { backgroundColor: "#245be0", borderColor: "#245be0" },
  selected: { color: "white" },
  disabled: { opacity: 0.45 },
  map: { width: "100%", overflow: "hidden", borderRadius: 12, backgroundColor: "#e5eaf0", alignItems: "center", justifyContent: "center" },
  image: { position: "absolute" },
  pin: { position: "absolute", width: 18, height: 18, borderRadius: 10, borderWidth: 3, borderColor: "white", backgroundColor: "#245be0" },
});
