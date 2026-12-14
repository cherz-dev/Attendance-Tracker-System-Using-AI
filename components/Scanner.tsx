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
  "data_matrix",
  "pdf417",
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

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    let zxingStop: { stop: () => void } | null = null;

    async function start() {
      const video = videoRef.current;
      if (!video) return;

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => Detector;
        }
      ).BarcodeDetector;
      if (DetectorCtor) detectorRef.current = new DetectorCtor({ formats: FORMATS });

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            facingMode: "environment",
          },
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch {
          setMsg("Camera blocked. Allow camera, or use Take photo.");
          return;
        }
      }

      const track = stream.getVideoTracks()[0];
      const caps = track.getCapabilities?.() as { focusMode?: string[] } | undefined;
      if (caps?.focusMode?.includes("continuous")) {
        await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
      }

      video.srcObject = stream;
      video.muted = true;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => {});
      if (stop) return;
      setMsg("Hold the barcode flat, filling the box. Laptop: move it slowly closer.");

      if (detectorRef.current) {
        timer = window.setInterval(async () => {
          if (stop || video.readyState < 2 || !detectorRef.current) return;
          try {
            const hits = await detectorRef.current.detect(video);
            if (hits[0]?.rawValue) emit(hits[0].rawValue);
          } catch {
            /* keep going */
          }
        }, 120);
      }

      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const { DecodeHintType, BarcodeFormat } = await import("@zxing/library");
        const hints = new Map();
        hints.set(DecodeHintType.TRY_HARDER, true);
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39,
          BarcodeFormat.CODABAR,
          BarcodeFormat.EAN_13,
          BarcodeFormat.QR_CODE,
          BarcodeFormat.ITF,
        ]);
        const reader = new BrowserMultiFormatReader(hints, 80);
        zxingStop = await reader.decodeFromVideoElement(video, (result) => {
          if (result) emit(result.getText());
        });
      } catch {
        /* detector may still work */
      }
    }

    void start();
    return () => {
      stop = true;
      window.clearInterval(timer);
      zxingStop?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function decodeStill(source: CanvasImageSource | HTMLImageElement) {
    if (detectorRef.current) {
      try {
        const hits = await detectorRef.current.detect(source as CanvasImageSource);
        if (hits[0]?.rawValue) {
          emit(hits[0].rawValue);
          return;
        }
      } catch {
        /* fall through */
      }
    }
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    const reader = new BrowserMultiFormatReader();
    if (source instanceof HTMLImageElement) {
      const result = await reader.decodeFromImageElement(source);
      emit(result.getText());
      return;
    }
    setMsg("Could not read that frame. Fill the camera with the barcode and try again.");
  }

  async function snap() {
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      setMsg("Camera is not ready yet.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setMsg("Reading the photo…");
    try {
      await decodeStill(canvas);
    } catch {
      setMsg("No barcode in that photo. Move closer, more light, barcode horizontal.");
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {});
    setMsg("Reading the photo…");
    try {
      await decodeStill(img);
    } catch {
      setMsg("No barcode in that photo.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div>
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
      <p style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" type="button" onClick={() => void snap()}>
          Snap and read
        </button>
        <label className="btn secondary" style={{ cursor: "pointer" }}>
          Upload ID photo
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
