"use client";

import { useEffect, useRef, useState } from "react";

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
  const [facing, setFacing] = useState<"user" | "environment" | "unknown">("unknown");
  const last = useRef("");
  const lastAt = useRef(0);
  const detectorRef = useRef<Detector | null>(null);
  const busy = useRef(false);

  function emit(text: string) {
    const cleaned = text.trim().replace(/\s+/g, "");
    if (!cleaned) return;
    const now = Date.now();
    if (cleaned === last.current && now - lastAt.current < 1800) return;
    last.current = cleaned;
    lastAt.current = now;
    setMsg(`Barcode text: ${cleaned}`);
    cb.current(cleaned);
  }

  /** Crop the yellow strip. Also return a horizontally flipped copy for front-camera mirror. */
  function cropBands(video: HTMLVideoElement) {
    const x = video.videoWidth * 0.04;
    const y = video.videoHeight * 0.38;
    const w = video.videoWidth * 0.92;
    const h = video.videoHeight * 0.22;
    if (w < 2 || h < 2) return [];

    const make = (flip: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(w * 2.2));
      canvas.height = Math.max(1, Math.floor(h * 2.2));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = false;
      if (flip) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
      return canvas;
    };

    const normal = make(false);
    const mirrored = make(true);
    return [normal, mirrored].filter(Boolean) as HTMLCanvasElement[];
  }

  async function tryDecode(
    canvas: HTMLCanvasElement,
    reader: { decodeFromCanvas: (c: HTMLCanvasElement) => Promise<{ getText: () => string } | null> },
  ) {
    if (detectorRef.current) {
      try {
        const hits = await detectorRef.current.detect(canvas);
        if (hits[0]?.rawValue) {
          emit(hits[0].rawValue);
          return true;
        }
      } catch {
        /* continue */
      }
    }
    try {
      const result = await reader.decodeFromCanvas(canvas);
      if (result) {
        emit(result.getText());
        return true;
      }
    } catch {
      /* no code */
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

      // Prefer back camera; fall back to any camera (laptop front cam).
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
            video: {
              facingMode: "user",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
          } catch {
            setMsg("Camera blocked. Allow camera, or use Upload barcode photo.");
            return;
          }
        }
      }

      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.() || {};
      const mode = (settings.facingMode as string) || "";
      const isFront = mode === "user" || (!mode && /front|facetime|integrated/i.test(track?.label || ""));
      setFacing(isFront ? "user" : mode === "environment" ? "environment" : "unknown");

      video.srcObject = stream;
      video.muted = true;
      video.setAttribute("playsinline", "true");
      // Do NOT CSS-mirror the video used for scanning — barcodes break when flipped only on screen.
      await video.play().catch(() => {});
      if (stop) return;

      setMsg(
        isFront
          ? "Front camera on. Hold the ID so the BARCODE lines fill the yellow strip (not the photo). Keep steady."
          : "Line ONLY the barcode inside the yellow strip. Cover the photo and other text.",
      );

      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();

      timer = window.setInterval(async () => {
        if (stop || busy.current || video.readyState < 2) return;
        busy.current = true;
        try {
          const bands = cropBands(video);
          for (const band of bands) {
            if (await tryDecode(band, reader)) break;
          }
        } finally {
          busy.current = false;
        }
      }, 280);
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
      const tryRegion = async (xR: number, yR: number, wR: number, hR: number) => {
        const canvas = document.createElement("canvas");
        const x = img.width * xR;
        const y = img.height * yR;
        const w = img.width * wR;
        const h = img.height * hR;
        canvas.width = Math.max(1, Math.floor(w));
        canvas.height = Math.max(1, Math.floor(h));
        const ctx = canvas.getContext("2d");
        if (!ctx) return false;
        ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
        if (detectorRef.current) {
          const hits = await detectorRef.current.detect(canvas);
          if (hits[0]?.rawValue) {
            emit(hits[0].rawValue);
            return true;
          }
        }
        try {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          const result = await new BrowserMultiFormatReader().decodeFromCanvas(canvas);
          if (result) {
            emit(result.getText());
            return true;
          }
        } catch {
          /* */
        }
        return false;
      };

      // Bottom strip first (college ID barcodes are usually at the bottom), then full, then middle.
      if (await tryRegion(0.02, 0.55, 0.96, 0.4)) return;
      if (await tryRegion(0, 0, 1, 1)) return;
      if (await tryRegion(0.05, 0.35, 0.9, 0.3)) return;

      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const result = await new BrowserMultiFormatReader().decodeFromImageElement(img);
      emit(result.getText());
    } catch {
      setMsg("Could not read a barcode. Upload a clear photo of only the barcode lines.");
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
            "polygon(0 0, 100% 0, 100% 38%, 4% 38%, 4% 60%, 96% 60%, 96% 38%, 100% 38%, 100% 100%, 0 100%)",
        }}
      />
      <div
        style={{
          pointerEvents: "none",
          position: "absolute",
          left: "4%",
          right: "4%",
          top: "38%",
          height: "22%",
          border: "3px solid #fbbf24",
          borderRadius: 8,
        }}
      />
      <p style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
      {facing === "user" && (
        <p className="muted">
          Laptop front camera: hold the card close, barcode horizontal in the yellow box. If it still fails, use Upload.
        </p>
      )}
      <label className="btn secondary" style={{ cursor: "pointer", marginTop: 8 }}>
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
  );
}
