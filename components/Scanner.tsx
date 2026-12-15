"use client";

import { useEffect, useRef, useState } from "react";
import { cleanBarcodeDisplay } from "@/lib/barcode";

type Hit = { rawValue: string };
type Detector = { detect: (source: CanvasImageSource) => Promise<Hit[]> };

const FORMATS = [
  "code_128",
  "code_39",
  "code_93",
  "codabar",
  "ean_13",
  "ean_8",
  "itf",
  "upc_a",
  "upc_e",
  "qr_code",
];

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [msg, setMsg] = useState("Starting camera…");
  const [hint, setHint] = useState("");
  // Front cams often show selfie-mirror; we un-mirror the preview for ID scanning.
  const [unmirrorPreview, setUnmirrorPreview] = useState(true);
  const last = useRef("");
  const lastAt = useRef(0);
  const detectorRef = useRef<Detector | null>(null);
  const busy = useRef(false);
  const readerRef = useRef<{ decodeFromCanvas: (c: HTMLCanvasElement) => unknown } | null>(null);

  function emit(text: string) {
    const cleaned = cleanBarcodeDisplay(text);
    if (!cleaned || cleaned.length < 4) return;
    const now = Date.now();
    if (cleaned === last.current && now - lastAt.current < 2000) return;
    last.current = cleaned;
    lastAt.current = now;
    setMsg(`Barcode: ${cleaned}`);
    cb.current(cleaned);
  }

  function enhance(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = g < 140 ? Math.max(0, g * 0.55) : Math.min(255, g * 1.35);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function makeCrop(
    video: HTMLVideoElement,
    yRatio: number,
    hRatio: number,
    flip: boolean,
  ) {
    const x = video.videoWidth * 0.03;
    const y = video.videoHeight * yRatio;
    const w = video.videoWidth * 0.94;
    const h = video.videoHeight * hRatio;
    if (w < 8 || h < 8) return null;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(w * 2.5));
    canvas.height = Math.max(1, Math.floor(h * 2.5));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return enhance(canvas);
  }

  async function tryDecode(canvas: HTMLCanvasElement) {
    if (detectorRef.current) {
      try {
        const hits = await detectorRef.current.detect(canvas);
        if (hits[0]?.rawValue) {
          emit(hits[0].rawValue);
          return true;
        }
      } catch {
        /* */
      }
    }
    const reader = readerRef.current;
    if (!reader) return false;
    try {
      const raw = reader.decodeFromCanvas(canvas);
      const result = (raw && typeof (raw as Promise<unknown>).then === "function"
        ? await (raw as Promise<unknown>)
        : raw) as { getText?: () => string } | null;
      const text = result?.getText?.();
      if (text) {
        emit(text);
        return true;
      }
    } catch {
      /* */
    }
    return false;
  }

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;

    async function start() {
      const video = videoRef.current;
      if (!video) return;

      const DetectorCtor = (
        window as unknown as { BarcodeDetector?: new (o?: { formats?: string[] }) => Detector }
      ).BarcodeDetector;
      if (DetectorCtor) detectorRef.current = new DetectorCtor({ formats: FORMATS });

      let usedFront = false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          });
          usedFront = true;
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
            usedFront = true;
          } catch {
            setMsg("Camera blocked. Use Upload barcode photo.");
            return;
          }
        }
      }

      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.() || {};
      const label = track?.label || "";
      const isFront =
        usedFront ||
        settings.facingMode === "user" ||
        /front|facetime|integrated|webcam/i.test(label);

      // Default: no selfie-mirror. Preview looks like a normal camera (readable card text).
      setUnmirrorPreview(isFront);
      if (isFront) {
        setHint("Normal view (not mirror). Hold the barcode in the yellow strip.");
      }

      video.srcObject = stream;
      video.muted = true;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => {});
      if (stop) return;
      setMsg("Put ONLY the barcode lines inside the yellow strip.");

      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      readerRef.current = new BrowserMultiFormatReader() as {
        decodeFromCanvas: (c: HTMLCanvasElement) => unknown;
      };

      const regions = [
        { y: 0.38, h: 0.24 },
        { y: 0.55, h: 0.28 },
        { y: 0.25, h: 0.22 },
      ];

      timer = window.setInterval(async () => {
        if (stop || busy.current || video.readyState < 2) return;
        busy.current = true;
        try {
          for (const r of regions) {
            for (const flip of [false, true]) {
              const band = makeCrop(video, r.y, r.h, flip);
              if (band && (await tryDecode(band))) return;
            }
          }
        } finally {
          busy.current = false;
        }
      }, 300);
    }

    void start();
    return () => {
      stop = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      const regions = [
        [0.02, 0.55, 0.96, 0.4],
        [0.02, 0.35, 0.96, 0.35],
        [0, 0, 1, 1],
      ] as const;
      for (const [xR, yR, wR, hR] of regions) {
        const canvas = document.createElement("canvas");
        const x = img.width * xR;
        const y = img.height * yR;
        const w = img.width * wR;
        const h = img.height * hR;
        canvas.width = Math.max(1, Math.floor(w));
        canvas.height = Math.max(1, Math.floor(h));
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
        enhance(canvas);
        if (detectorRef.current) {
          try {
            const hits = await detectorRef.current.detect(canvas);
            if (hits[0]?.rawValue) {
              emit(hits[0].rawValue);
              return;
            }
          } catch {
            /* */
          }
        }
        try {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          const reader = new BrowserMultiFormatReader();
          const raw = reader.decodeFromCanvas(canvas) as unknown;
          const result = (raw && typeof (raw as Promise<unknown>).then === "function"
            ? await (raw as Promise<unknown>)
            : raw) as { getText?: () => string } | null;
          const text = result?.getText?.();
          if (text) {
            emit(text);
            return;
          }
        } catch {
          /* */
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
    <div style={{ position: "relative" }}>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        style={{
          width: "100%",
          minHeight: 280,
          borderRadius: 12,
          background: "#111",
          objectFit: "cover",
          // Un-mirror front-camera selfie view so the card looks normal / readable
          transform: unmirrorPreview ? "scaleX(-1)" : "none",
        }}
      />
      <div
        style={{
          pointerEvents: "none",
          position: "absolute",
          inset: 0,
          borderRadius: 12,
          boxShadow: "inset 0 0 0 2000px rgba(0,0,0,0.45)",
          clipPath:
            "polygon(0 0, 100% 0, 100% 38%, 3% 38%, 3% 62%, 97% 62%, 97% 38%, 100% 38%, 100% 100%, 0 100%)",
        }}
      />
      <div
        style={{
          pointerEvents: "none",
          position: "absolute",
          left: "3%",
          right: "3%",
          top: "38%",
          height: "24%",
          border: "3px solid #fbbf24",
          borderRadius: 8,
        }}
      />
      <p style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
      {hint && <p className="muted">{hint}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <button
          type="button"
          className="btn secondary"
          onClick={() => setUnmirrorPreview((v) => !v)}
        >
          {unmirrorPreview ? "Preview: Normal" : "Preview: Mirror"}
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
