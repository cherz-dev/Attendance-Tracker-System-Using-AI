"use client";

import { useEffect, useRef, useState } from "react";
import { cleanBarcodeDisplay } from "@/lib/barcode";

type Hit = { rawValue: string };
type Detector = { detect: (source: CanvasImageSource) => Promise<Hit[]> };
type DetectorCtor = {
  new (o?: { formats?: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
};
type ZReader = { decodeFromCanvas: (c: HTMLCanvasElement) => { getText?: () => string } | null };
type Region = { x: number; y: number; w: number; h: number };

// ONLY the barcode types ID cards use. Loose types (ITF, Codabar, EAN, UPC, QR) have no
// start/stop or checksum protection, so they "read" random text/lines on the card as fake codes.
// If your ID uses another type, add it here (native names) AND in ensureReader() below.
const FORMATS = ["code_128", "code_39"];

// Roll pattern used across the app (see lib/barcode.ts). A pattern match needs fewer confirmations.


// Same strip is drawn on screen AND cropped for decoding, so they always match.
const STRIP = { top: 0.25, height: 0.50 };
const FULL: Region = { x: 0, y: 0, w: 1, h: 1 };
const BAND: Region = { x: 0.03, y: STRIP.top, w: 0.94, h: STRIP.height };

/** Stretch contrast using the 2nd–98th percentile (adapts to any webcam / lighting). */
function stretchContrast(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0;
    d[i] = g;
    hist[g]++;
  }
  const total = canvas.width * canvas.height;
  let lo = 0;
  let acc = 0;
  while (lo < 255 && acc + hist[lo] < total * 0.02) acc += hist[lo++];
  let hi = 255;
  acc = 0;
  while (hi > 0 && acc + hist[hi] < total * 0.02) acc += hist[hi--];
  if (hi - lo < 20) hi = Math.min(255, lo + 20);
  const k = 255 / (hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, (d[i] - lo) * k));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
}

function drawRegion(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  r: Region,
  flip: boolean,
  normalize: boolean,
) {
  const w = sw * r.w;
  const h = sh * r.h;
  if (w < 8 || h < 8) return null;
  // Preserve native webcam pixels; avoid interpolating narrow barcode bars.
  const scale = Math.min(1, 2560 / w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.imageSmoothingQuality = "high";
  if (flip) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sw * r.x, sh * r.y, w, h, 0, 0, canvas.width, canvas.height);
  if (normalize) stretchContrast(ctx, canvas);
  return canvas;
}

function cameraErrorMessage(e: unknown) {
  const name = (e as { name?: string })?.name || "";
  if (!window.isSecureContext) return "Camera needs HTTPS (or localhost). Use the Upload barcode photo button.";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera permission blocked. Click the lock icon in the address bar → allow Camera → reload.";
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return "No camera found on this device. Use Upload barcode photo or type the roll.";
  if (name === "NotReadableError" || name === "AbortError")
    return "Camera is busy (Zoom / Meet / another tab is using it). Close it and reload.";
  return "Could not start the camera. Use Upload barcode photo or type the roll.";
}

async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("no mediaDevices", "SecurityError");
  const tries: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } } },
    { audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 } } },
    { audio: false, video: true },
  ];
  let lastErr: unknown;
  for (const c of tries) {
    try {
      return await navigator.mediaDevices.getUserMedia(c);
    } catch (e) {
      lastErr = e;
      const n = (e as { name?: string })?.name;
      if (n === "NotAllowedError" || n === "SecurityError" || n === "NotReadableError") break;
    }
  }
  throw lastErr;
}

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [msg, setMsg] = useState("Starting camera…");
  const [hint, setHint] = useState("");
  const [info, setInfo] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [active, setActive] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const captureNow = useRef<() => void>(() => {});
  const mobileCapture = useRef<HTMLInputElement>(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => { setMobile(/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))); }, []);
  const [green, setGreen] = useState(false);
  const greenTimer = useRef(0);
  const [cameraVersion, setCameraVersion] = useState(0);
  // A webcam stream is NOT mirrored by the browser, so default = normal view.
  const [mirror, setMirror] = useState(false);
  const [ratio, setRatio] = useState("16 / 9");
  const last = useRef("");
  const lastAt = useRef(0);
  const detectorRef = useRef<Detector | null>(null);
  const readerRef = useRef<ZReader | null>(null);
  const busy = useRef(false);

  function emit(text: string) {
    const cleaned = cleanBarcodeDisplay(text);
    if (!cleaned) return;
    const now = Date.now();
    if (cleaned === last.current && now - lastAt.current < 10000) return;
    last.current = cleaned;
    lastAt.current = now;
    setMsg(cleaned);
    setGreen(true);
    window.clearTimeout(greenTimer.current);
    greenTimer.current = window.setTimeout(() => { setGreen(false); setMsg("Scanning… show the next ID"); }, 1800);
    cb.current(cleaned);
  }

  async function makeDetector(): Promise<Detector | null> {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (!Ctor) return null;
    try {
      let formats: string[] | undefined;
      if (Ctor.getSupportedFormats) {
        const sup = await Ctor.getSupportedFormats();
        formats = FORMATS.filter((f) => sup.includes(f));
        if (formats.length === 0) return null;
      }
      // Passing an unsupported format throws on some browsers (e.g. Chrome on Mac).
      return new Ctor(formats ? { formats } : undefined);
    } catch {
      return null;
    }
  }

  async function ensureReader(): Promise<ZReader> {
    if (readerRef.current) return readerRef.current;
    const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
      import("@zxing/browser"),
      import("@zxing/library"),
    ]);
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128, BarcodeFormat.CODE_39]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    readerRef.current = new BrowserMultiFormatReader(hints) as unknown as ZReader;
    return readerRef.current;
  }

  async function decodeCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
    const det = detectorRef.current;
    if (det) {
      try {
        const hits = await det.detect(canvas);
        for (const hit of hits) { const roll = cleanBarcodeDisplay(hit.rawValue); if (roll) return roll; }
      } catch {
        /* fall through to ZXing */
      }
    }
    try {
      const reader = await ensureReader();
      const text = reader.decodeFromCanvas(canvas)?.getText?.();
      if (text && cleanBarcodeDisplay(text)) return cleanBarcodeDisplay(text);
    } catch {
      /* Try a linear-barcode decoder with global threshold below. */
    }
    try {
      const { MultiFormatReader, BarcodeFormat, DecodeHintType, RGBLuminanceSource, BinaryBitmap, GlobalHistogramBinarizer } = await import("@zxing/library");
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const { width, height } = canvas;
      const rgba = ctx.getImageData(0, 0, width, height).data;
      const gray = new Uint8ClampedArray(width * height);
      for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i*4] + 2*rgba[i*4+1] + rgba[i*4+2]) >> 2;
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_39, BarcodeFormat.CODE_128]);
      hints.set(DecodeHintType.TRY_HARDER, true);
      const reader = new MultiFormatReader();
      const result = reader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(new RGBLuminanceSource(gray, width, height))), hints);
      return cleanBarcodeDisplay(result.getText()) || null;
    } catch { return null; }
  }

  async function decodeSnapshot(source: HTMLCanvasElement) {
    const sw = source.width, sh = source.height;
    const regions = [BAND, FULL, { x: 0.02, y: 0.55, w: 0.96, h: 0.43 }];
    for (const region of regions) {
      for (const normalize of [false, true]) {
        const canvas = drawRegion(source, sw, sh, region, false, normalize);
        if (!canvas) continue;
        const text = await decodeCanvas(canvas);
        if (text) return text;
        // Try enlarged still-image crops, retaining hard barcode edges.
        if (canvas.width < 1600) {
          const zoom = document.createElement("canvas");
          zoom.width = canvas.width * 2;
          zoom.height = canvas.height * 2;
          const ctx = zoom.getContext("2d");
          if (ctx) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(canvas, 0, 0, zoom.width, zoom.height);
            const enlarged = await decodeCanvas(zoom);
            if (enlarged) return enlarged;
          }
        }
      }
    }
    return null;
  }

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    setActive(false);
    setAttempts(0);
    setSnapshot(null);
    setProcessing(false);
    setGreen(false);
    setMsg("Starting camera…");

    async function start() {
      const video = videoRef.current;
      if (!video) return;

      try {
        stream = await openCamera();
      } catch (e) {
        if (!stop) setMsg(cameraErrorMessage(e));
        return;
      }
      if (stop) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const track = stream.getVideoTracks()[0];
      // Ask for continuous autofocus where the camera supports it (most laptop cams ignore this).
      try {
        await track?.applyConstraints({ advanced: [{ focusMode: "continuous" }] } as unknown as MediaTrackConstraints);
      } catch {
        /* not supported */
      }

      video.srcObject = stream;
      video.muted = true;
      video.setAttribute("playsinline", "true");
      try { await video.play(); } catch { if (!stop) setMsg("Camera preview failed. Restart camera."); return; }
      if (stop) return;

      if (video.videoWidth && video.videoHeight) setRatio(`${video.videoWidth} / ${video.videoHeight}`);

      detectorRef.current = await makeDetector();
      if (stop) return;
      try { await ensureReader(); } catch {
        if (!detectorRef.current) { setMsg("Barcode decoder failed to load. Reload the page or type the roll."); return; }
      }
      if (stop) return;

      setInfo(
        `${track?.label || "Camera"} · ${video.videoWidth}×${video.videoHeight} · ${
          detectorRef.current ? "native + ZXing" : "ZXing"
        }`,
      );
      setHint("Make the barcode fill the white box width, flat & horizontal. 20–30 cm away, no glare on the laminate. The full frame is also checked if needed.");
      setMsg("Scanning… center the barcode inside the white box.");
      setActive(true);

      async function capture(manual = false) {
        if (stop || busy.current || !video || video.readyState < 2 || !video.videoWidth) return;
        busy.current = true;
        setProcessing(true);
        setAttempts(n => n + 1);
        const still = document.createElement("canvas");
        still.width = video.videoWidth;
        still.height = video.videoHeight;
        try {
          const ctx = still.getContext("2d");
          if (!ctx) throw new Error("Canvas unavailable");
          ctx.drawImage(video, 0, 0);
          // Keep a frozen, independent image throughout decoding.
          if (manual) setSnapshot(still.toDataURL("image/jpeg", 0.8));
          const text = await decodeSnapshot(still);
          if (stop) return;
          if (text) {
            if (text !== last.current || Date.now() - lastAt.current >= 10000) {
              setSnapshot(still.toDataURL("image/jpeg", 0.8));
              emit(text);
            }
          } else {
            if (manual || Date.now() - lastAt.current > 1800) setMsg("Scanning… no barcode yet. Hold the card steady or move closer.");
          }
        } catch {
          if (!stop) setMsg("Capture failed. Restart camera and try again.");
        } finally {
          busy.current = false;
          if (!stop) setProcessing(false);
        }
      }
      captureNow.current = () => { void capture(true); };
      timer = window.setInterval(() => { void capture(); }, 700);
      void capture();
    }

    void start();
    return () => {
      stop = true;
      window.clearInterval(timer);
      captureNow.current = () => {};
      window.clearTimeout(greenTimer.current);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraVersion]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      setMsg("Decoding captured photo…");
      if (!detectorRef.current) detectorRef.current = await makeDetector();
      const sw = img.naturalWidth;
      const sh = img.naturalHeight;
      if (mobile) {
        const still = drawRegion(img, sw, sh, FULL, false, false);
        if (still) {
          setSnapshot(still.toDataURL("image/jpeg", 0.8));
          const roll = await decodeSnapshot(still);
          if (roll) { emit(roll); return; }
        }
      }
      const regions: Region[] = [
        FULL,
        { x: 0.02, y: 0.55, w: 0.96, h: 0.4 },
        { x: 0.02, y: 0.35, w: 0.96, h: 0.35 },
      ];
      for (const region of regions) {
        for (const normalize of [false, true]) {
          const c = drawRegion(img, sw, sh, region, false, normalize);
          if (!c) continue;
          const text = await decodeCanvas(c);
          if (text && cleanBarcodeDisplay(text)) {
            emit(text);
            return;
          }
        }
      }
      setMsg("Could not read barcode. Crop so only the black barcode lines are clear.");
    } catch {
      setMsg("Could not read that image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div>
      {/* Overlay is positioned against the video box only, so the strip lines up with what is decoded. */}
      <div style={{ position: "relative", width: "100%", aspectRatio: ratio, borderRadius: 12, overflow: "hidden", background: "#111" }}>
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            transform: mirror ? "scaleX(-1)" : "none",
          }}
        />
        <div
          style={{
            pointerEvents: "none",
            position: "absolute",
            inset: 0,
            boxShadow: "inset 0 0 0 2000px rgba(0,0,0,0.45)",
            clipPath: `polygon(0 0, 100% 0, 100% ${STRIP.top * 100}%, 3% ${STRIP.top * 100}%, 3% ${(STRIP.top + STRIP.height) * 100}%, 97% ${(STRIP.top + STRIP.height) * 100}%, 97% ${STRIP.top * 100}%, 100% ${STRIP.top * 100}%, 100% 100%, 0 100%)`,
          }}
        />
        <div
          style={{
            pointerEvents: "none",
            position: "absolute",
            left: "3%",
            right: "3%",
            top: `${STRIP.top * 100}%`,
            height: `${STRIP.height * 100}%`,
            border: `3px solid ${green ? "#22c55e" : "#fff"}`,
            boxShadow: green ? "0 0 24px #22c55e" : "none",
            borderRadius: 8,
          }}
        />
        {active && !green && <div className="barcode-sweep" style={{ position: "absolute", left: "5%", right: "5%", top: "50%", height: 2, background: "#fff", pointerEvents: "none" }} />}
        <div style={{position:"absolute",top:8,left:8,background:green?"#166534":"#111c",color:"white",padding:"4px 8px",borderRadius:6}}>{green ? "Barcode detected" : active ? "● Scanning live" : "Camera starting / stopped"}</div>
      </div>
      <p role="status" style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
      {active && <p className="muted">Snapshots captured: {attempts} · {processing ? "Decoding photo…" : "Waiting for next capture"}</p>}
      {snapshot && <details style={{marginTop:8}}><summary>Last captured photo</summary><img src={snapshot} alt="Captured camera frame" style={{width:"100%",borderRadius:8}} /></details>}
      {hint && <p className="muted">{hint}</p>}
      {info && (
        <p className="muted" style={{ fontSize: "0.75rem" }}>
          {info}
        </p>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        {mobile && <><button type="button" className="btn" style={{width:"100%"}} onClick={() => mobileCapture.current?.click()}>Take ID photo &amp; decode</button><input ref={mobileCapture} type="file" accept="image/*" capture="environment" hidden onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; void onFile(file); }} /></>}
        <button type="button" className="btn" disabled={!active || processing} onClick={() => captureNow.current()}>Capture &amp; decode</button>
        <button type="button" className="btn secondary" onClick={() => setCameraVersion(v => v + 1)}>Restart camera</button>
        <button type="button" className="btn secondary" onClick={() => setMirror((v) => !v)}>
          {mirror ? "Preview: Mirror" : "Preview: Normal"}
        </button>
        <label className="btn secondary" style={{ cursor: "pointer" }}>
          Upload barcode photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </label>
      </div>
    </div>
  );
}
