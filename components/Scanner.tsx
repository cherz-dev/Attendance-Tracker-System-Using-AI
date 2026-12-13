"use client";

import { useEffect, useRef, useState } from "react";

type BarcodeHit = { rawValue: string };
type Detector = { detect: (source: HTMLVideoElement) => Promise<BarcodeHit[]> };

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

  useEffect(() => {
    let stop = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    let zxingControls: { stop: () => void } | null = null;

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

    async function start() {
      const video = videoRef.current;
      if (!video) return;

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => Detector;
        }
      ).BarcodeDetector;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        setMsg("Camera blocked. Allow camera in the browser address bar, then refresh.");
        return;
      }

      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play().catch(() => {});
      if (stop) return;

      if (DetectorCtor) {
        setMsg("Camera on — hold the barcode flat. Any barcode text will show here.");
        const detector = new DetectorCtor({ formats: FORMATS });
        timer = window.setInterval(async () => {
          if (stop || video.readyState < 2) return;
          try {
            const hits = await detector.detect(video);
            if (hits[0]?.rawValue) emit(hits[0].rawValue);
          } catch {
            /* keep scanning */
          }
        }, 180);
        return;
      }

      setMsg("Camera on — reading barcode… hold it steady in the light.");
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        zxingControls = await reader.decodeFromVideoElement(video, (result) => {
          if (result) emit(result.getText());
        });
      } catch {
        if (!stop) setMsg("Scanner failed to start. Type the roll number instead.");
      }
    }

    void start();

    return () => {
      stop = true;
      window.clearInterval(timer);
      zxingControls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        style={{
          width: "100%",
          minHeight: 260,
          borderRadius: 12,
          background: "#111",
          objectFit: "cover",
        }}
      />
      <p style={{ marginTop: 8, fontWeight: 700 }}>{msg}</p>
    </div>
  );
}
