"use client";

import { useEffect, useRef, useState } from "react";

type Hit = { rawValue: string };
type Detector = { detect: (source: CanvasImageSource) => Promise<Hit[]> };

const FORMATS = [
  "code_128", "code_39", "code_93", "codabar", "ean_13", "ean_8",
  "itf", "upc_a", "upc_e", "qr_code",
];

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [msg, setMsg] = useState("Starting camera…");
  const last = useRef("");
  const lastAt = useRef(0);
  const detectorRef = useRef<Detector | null>(null);

  function emit(text: string) {
    const cleaned = text.trim();
    if (!cleaned) return;
    const now = Date.now();
    if (cleaned === last.current && now - lastAt.current < 1800) return;
    last.current = cleaned;
    lastAt.current = now;
    setMsg(`Barcode text: ${cleaned}`);
    cb.current(cleaned);
  }

  function cropBand(video: HTMLVideoElement) {
    const canvas = document.createElement("canvas");
    const x = video.videoWidth * 0.06;
    const y = video.videoHeight * 0.4;
    const w = video.videoWidth * 0.88;
    const h = video.videoHeight * 0.18;
    canvas.width = Math.max(1, Math.floor(w * 2));
    canvas.height = Math.max(1, Math.floor(h * 2));
    const ctx = canvas.getContext("2d");
    if (!ctx || w < 2) return null;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;

    async function start() {
      const video = videoRef.current;
      if (!video) return;
      const DetectorCtor = (window as unknown as { BarcodeDetector?: new (o?: { formats?: string[] }) => Detector }).BarcodeDetector;
      if (DetectorCtor) detectorRef.current = new DetectorCtor({ formats: FORMATS });

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        } catch {
          setMsg("Camera blocked. Allow camera, or upload a photo of the barcode only.");
          return;
        }
      }

      video.srcObject = stream;
      video.muted = true;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => {});
      if (stop) return;
      setMsg("Line ONLY the barcode inside the bright strip. Cover the photo and other text.");

      timer = window.setInterval(async () => {
        if (stop || video.readyState < 2) return;
        const band = cropBand(video);
        if (!band) return;
        if (detectorRef.current) {
          try {
            const hits = await detectorRef.current.detect(band);
            if (hits[0]?.rawValue) {
              emit(hits[0].rawValue);
              return;
            }
          } catch { /* retry */ }
        }
        try {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          const reader = new BrowserMultiFormatReader(undefined, 120);
          const result = await reader.decodeFromCanvas(band);
          if (result) emit(result.getText());
        } catch { /* no code in this frame */ }
      }, 250);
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
      const canvas = document.createElement("canvas");
      const x = img.width * 0.05;
      const y = img.height * 0.35;
      const w = img.width * 0.9;
      const h = img.height * 0.28;
      canvas.width = Math.floor(w);
      canvas.height = Math.floor(h);
      canvas.getContext("2d")?.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
      if (detectorRef.current) {
        const hits = await detectorRef.current.detect(canvas);
        if (hits[0]?.rawValue) {
          emit(hits[0].rawValue);
          return;
        }
      }
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const result = await new BrowserMultiFormatReader().decodeFromImageElement(img);
      emit(result.getText());
    } catch {
      setMsg("Could not read a barcode. Crop the photo so only the barcode lines are visible.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div style={{ position: "relative" }}>
      <video ref={videoRef} muted playsInline autoPlay style={{ width: "100%", minHeight: 280, borderRadius: 12, background: "#111", objectFit: "cover" }} />
      <div style={{ pointerEvents: "none", position: "absolute", inset: 0, borderRadius: 12, boxShadow: "inset 0 0 0 2000px rgba(0,0,0,0.45)", clipPath: "polygon(0 0, 100% 0, 100% 40%, 6% 40%, 6% 58%, 94% 58%, 94% 40%, 100% 40%, 100% 100%, 0 100%)" }} />
      <div style={{ pointerEvents: "none", position: "absolute", left: "6%", right: "6%", top: "40%", height: "18%", border: "3px solid #fbbf24", borderRadius: 8 }} />
      <p style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
      <label className="btn secondary" style={{ cursor: "pointer" }}>
        Upload barcode photo
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
    </div>
  );
}
