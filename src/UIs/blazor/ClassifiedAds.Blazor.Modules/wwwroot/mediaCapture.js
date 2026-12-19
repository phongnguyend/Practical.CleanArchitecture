import jsQR from "./jsqr.min.js";

export function mountMedia(root) {
  const get = selector => root.querySelector(selector);
  const menu = get("[data-menu]");
  const surface = get("[data-surface]");
  const panel = get("[data-preview]");
  const actions = get("[data-actions]");
  const message = get("[role=status]");
  const title = get("[data-title]");
  const hint = get("[data-description]");
  let generation = 0;
  let release = () => {};
  function element(parent, tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  function button(label, run, parent = actions, style = "") {
    const node = element(parent, "button", label);
    node.type = "button";
    node.className = style.includes("stop") ? "btn btn-danger" : style ? "btn btn-primary" : "btn btn-secondary";
    node.onclick = async () => {
      const id = generation;
      try {
        await run();
      } catch (error) {
        if (generation === id && error.name !== "AbortError") {
          message.textContent = error.message;
        }
      }
    };
    return node;
  }
  function reset() {
    generation++;
    release();
    release = () => {};
    actions.replaceChildren();
    panel.replaceChildren();
    message.textContent = "";
  }
  function show(tool) {
    reset();
    menu.hidden = !!tool;
    surface.hidden = !tool;
    if (!tool) {
      return;
    }
    title.textContent = tool.textContent.trim();
    hint.textContent = tool.dataset.hint;
    const key = tool.dataset.tool;
    if (key === "signature") {
      signature();
    } else {
      button(key === "screen" ? "Choose screen" : key === "voice" ? "Start recording" : "Start camera", () => capture(key), actions, "primary");
    }
  }
  function restart(key) {
    show(menu.querySelector('[data-tool="' + key + '"]'));
  }
  function preview(key, blob) {
    reset();
    const type = blob.type.split(";")[0];
    const ext = type === "image/png" ? "png" : type === "audio/mp4" ? "m4a" : type.includes("mp4") ? "mp4" : "webm";
    const file = new File([blob], key + "." + ext, {type});
    const url = URL.createObjectURL(file);
    release = () => URL.revokeObjectURL(url);
    const player = element(panel, key === "voice" ? "audio" : ext === "png" ? "img" : "video");
    player.className = "w-100 mb-3 rounded";
    player.style.maxHeight = "48vh";
    player.style.objectFit = "contain";
    player.controls = true;
    player.playsInline = true;
    player.alt = "Preview";
    player.src = url;
    if (navigator.canShare?.({files: [file]})) {
      const share = button("Share", async () => {
        share.disabled = true;
        try {
          await navigator.share({files: [file]});
        } finally {
          share.disabled = false;
        }
      }, actions, "primary");
    }
    const save = element(actions, "a", "Download");
    save.href = url;
    save.download = file.name;
    save.className = "btn btn-outline-primary";
    button("Start over", () => restart(key));
  }
  function snapshot(canvas, key) {
    const id = generation;
    canvas.toBlob(blob => {
      if (id === generation && blob) {
        preview(key, blob);
      }
    });
  }
  function signature() {
    const canvas = element(panel, "canvas");
    canvas.className = "border rounded mb-3 w-100";
    canvas.style.touchAction = "none";
    canvas.width = 1200;
    canvas.height = 640;
    canvas.setAttribute("aria-label", "Signature pad");
    const ctx = canvas.getContext("2d");
    const strokes = [];
    let pointer;
    const undo = button("Undo", () => {
      strokes.pop();
      paint();
    });
    button("Clear", () => {
      strokes.length = 0;
      paint();
    });
    const save = button("Preview", () => snapshot(canvas, "signature"), actions, "primary");
    function paint() {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#162951";
      ctx.lineJoin = ctx.lineCap = "round";
      for (const stroke of strokes) {
        ctx.beginPath();
        ctx.moveTo(...stroke[0]);
        for (const point of stroke) {
          ctx.lineTo(...point);
        }
        ctx.stroke();
      }
      save.disabled = undo.disabled = !strokes.length;
    }
    canvas.onpointerdown = e => {
      if (e.isPrimary) {
        canvas.setPointerCapture(e.pointerId);
        pointer = e.pointerId;
        strokes.push([]);
        canvas.onpointermove(e);
      }
    };
    canvas.onpointermove = e => {
      if (pointer === e.pointerId && strokes.length) {
        strokes.at(-1).push([e.offsetX * canvas.width / canvas.clientWidth, e.offsetY * canvas.height / canvas.clientHeight]);
        paint();
      }
    };
    canvas.onlostpointercapture = () => {
      pointer = undefined;
    };
    paint();
  }

  async function capture(key) {
    reset();
    const id = generation;
    const current = () => generation === id;
    const voice = key === "voice";
    const screen = key === "screen";
    const devices = navigator.mediaDevices;
    let stream, timer, recorder;
    function stop() {
      clearInterval(timer);
      if (recorder?.state === "recording") {
        recorder.stop();
      }
      stream?.getTracks().forEach(track => track.stop());
    }
    release = stop;
    try {
      if (!(screen ? devices?.getDisplayMedia : devices?.getUserMedia)) {
        throw new Error("Capture unavailable. Use HTTPS and a browser that supports this tool.");
      }
      message.textContent = "Waiting for permission\u2026";
      stream = await (screen ? devices.getDisplayMedia({video:true}) : devices.getUserMedia({
        audio: voice || key === "video", video: !voice && {facingMode:"environment"}
      }));
      if (!current()) {
        stop();
        return;
      }
      message.textContent = "";
      const onEnded = () => {
        if (current()) {
          if (recorder) {
            stop();
          } else {
            restart(key);
          }
        }
      };
      for (const track of stream.getTracks()) {
        track.onended = onEnded;
      }
      if (!voice) {
        const video = element(panel, "video");
        video.className = "w-100 mb-3 rounded";
        video.style.maxHeight = "48vh";
        video.muted = video.playsInline = true;
        video.srcObject = stream;
        await video.play();
        if (!current()) {
          return;
        }
        if (key === "photo" || key === "qr") {
          const canvas = document.createElement("canvas");
          const scale = key === "qr" ? Math.min(1, 800 / Math.max(video.videoWidth,video.videoHeight)) : 1;
          canvas.width = video.videoWidth * scale;
          canvas.height = video.videoHeight * scale;
          const ctx = canvas.getContext("2d", {willReadFrequently:true});
          const draw = () => ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          if (key === "photo") {
            button("Capture", () => {
              draw();
              snapshot(canvas, key);
            }, actions, "primary");
          } else {
            message.textContent = "Scanning\u2026";
            timer = setInterval(() => {
              draw();
              const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(pixels.data, pixels.width, pixels.height);
              if (code) {
                reset();
                element(panel, "output", code.data);
                button("Scan again", () => restart(key));
              }
            }, 250);
          }
          button("Cancel", () => restart(key));
          return;
        }
      }
      function record() {
        recorder = new MediaRecorder(stream);
        const parts = [];
        recorder.ondataavailable = e => {
          if (e.data.size) {
            parts.push(e.data);
          }
        };
        recorder.onstop = () => {
          stop();
          if (current()) {
            if (parts.length) {
              preview(key, new Blob(parts, {type:parts[0].type || recorder.mimeType}));
            } else {
              restart(key);
              message.textContent = "No recording received. Try again.";
            }
          }
        };
        recorder.start(1000);
        actions.replaceChildren();
        button("Stop recording", stop, actions, "primary stop");
        const started = Date.now();
        message.textContent = "Recording\u2026";
        timer = setInterval(() => {
          const elapsed = Math.floor((Date.now() - started) / 1000);
          message.textContent = "Recording \u00b7 " + elapsed + " / 180 s";
          if (elapsed >= 180) {
            stop();
          }
        }, 1000);
      }
      if (voice) {
        record();
      } else {
        button("Start recording", () => {
          try {
            record();
          } catch (error) {
            restart(key);
            message.textContent = error.message;
          }
        }, actions, "primary");
        button("Cancel", () => restart(key));
      }
    } catch (error) {
      stop();
      if (current()) {
        restart(key);
        message.textContent = error.name === "NotAllowedError" ? "Access denied or cancelled. Check permissions and try again." : error.message;
      }
    }
  }

  const back = get("[data-back]");
  back.onclick = () => show();
  menu.onclick = event => {
    const tool = event.target.closest("[data-tool]");
    if (tool) {
      show(tool);
    }
  };
  const leave = () => show();
  window.addEventListener("pagehide", leave);
  const observer = new MutationObserver(() => {
    if (!root.isConnected) {
      dispose();
    }
  });
  observer.observe(document.body, {childList:true, subtree:true});
  function dispose() {
    observer.disconnect();
    window.removeEventListener("pagehide", leave);
    back.onclick = menu.onclick = null;
    reset();
  }
  return dispose;
}
