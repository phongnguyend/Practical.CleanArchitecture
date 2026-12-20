import "./MediaPlayground.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { registerPlugin } from "@capacitor/core";
import ActionIcon from "../../components/ActionIcon/ActionIcon";
import ScreenHeader from "../../components/PageHeader/ScreenHeader";

const media = registerPlugin<{ open(options: { tool: string }): Promise<{ state: string }> }>("PhoneMedia");
const execute = async (tool: string) => (await media.open({ tool })).state;

export default function MediaPlayground() {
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
  const label = (value: string) => <p className="text-break">{value}</p>;

  function pad() {
    function point(e: React.PointerEvent<SVGSVGElement>) {
      const rect = e.currentTarget.getBoundingClientRect();
      return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
    }
    return (
      <svg viewBox="0 0 1200 600" aria-label="Signature pad"
        style={{ width: "100%", touchAction: "none", background: "white", borderRadius: 12 }}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draw(point(e), true);
        }}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            draw(point(e), false);
          }
        }}>
        {lines.map((line, i) => <polyline key={i} points={line.map(([x, y]) => [x * 1200, y * 600].join(",")).join(" ")}
          fill="none" stroke="#162951" strokeWidth="5" strokeLinecap="round" />)}
      </svg>
    );
  }

  return (
    <>
      <ScreenHeader title="Media" />
      {state === "idle" ? (
        <>
          {label("Capture and preview on this device. Choose what to share.")}
          <div className="media-tool-grid">
            <button type="button" className="btn btn-secondary" onClick={() => void run("photo")}>
              <ActionIcon action="photo" /> Take picture
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void run("voice")}>
              <ActionIcon action="voice" /> Record voice
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void run("video")}>
              <ActionIcon action="video" /> Record video
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void run("screen")}>
              <ActionIcon action="screen" /> Record screen
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void run("qr")}>
              <ActionIcon action="qr" /> Scan QR
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              setLines([]);
              setState("signature");
            }}>
              <ActionIcon action="signature" /> Draw signature
            </button>
          </div>
        </>
      ) : state === "signature" ? (
        <>
          {label("Sign inside the box with your finger.")}
          {pad()}
          <div className="signature-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setLines(lines.slice(0, -1))}>
              <ActionIcon action="back" /> Undo
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setLines([])}>
              <ActionIcon action="delete" /> Clear
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => {
            if (lines.length) {
              void run("signature:" + JSON.stringify(lines));
            }
          }}>
            <ActionIcon action="view" /> Preview
          </button>
        </>
      ) : state === "recording" ? (
        <>
          {label("Recording locally")}
          <button type="button" className="btn btn-secondary" onClick={() => void run("stop")}>
            <ActionIcon action="voice" /> Stop recording
          </button>
        </>
      ) : state === "ready" ? (
        <>
          {label("Capture ready")}
          <button type="button" className="btn btn-secondary" onClick={() => void run("preview")}>
            <ActionIcon action="view" /> Preview
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void run("share")}>
            <ActionIcon action="upload" /> Share
          </button>
        </>
      ) : label(state === "waiting" ? "Waiting for capture..." : state.slice(state.indexOf(":") + 1))}
      {state !== "idle" && state !== "recording" && <button type="button" className="btn btn-secondary" onClick={() => void run("reset")}>
            <ActionIcon action="back" /> Back to Media
          </button>}
    </>
  );
}
