"use client";

import { useEffect, useRef, useState } from "react";

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [msg, setMsg] = useState("Starting camera…");
  const last = useRef("");
  const lastAt = useRef(0);

  useEffect(() => {
    let stop = false;
    let scanner: { stop: () => Promise<void> } | null = null;

    (async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (stop || !host.current) return;

        // Clear any previous children so Html5Qrcode can mount cleanly
        host.current.innerHTML = "";
        const id = "barcode-region";
        host.current.id = id;

        const inst = new Html5Qrcode(id, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.CODE_93,
            Html5QrcodeSupportedFormats.CODABAR,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        } as ConstructorParameters<typeof Html5Qrcode>[1]);

        scanner = inst;

        const config = {
          fps: 15,
          // Wide box helps 1D ID-card barcodes
          qrbox: (viewW: number, viewH: number) => ({
            width: Math.floor(Math.min(viewW * 0.92, 420)),
            height: Math.floor(Math.min(viewH * 0.35, 160)),
          }),
          aspectRatio: 1.777,
          disableFlip: false,
        };

        const onSuccess = (text: string) => {
          const cleaned = text.trim();
          if (!cleaned) return;
          const now = Date.now();
          // Ignore same code for 2s so we don't spam
          if (cleaned === last.current && now - lastAt.current < 2000) return;
          last.current = cleaned;
          lastAt.current = now;
          setMsg(`Scanned: ${cleaned}`);
          cb.current(cleaned);
        };

        try {
          // Prefer back camera on phones
          await inst.start({ facingMode: "environment" }, config, onSuccess, () => {});
          if (!stop) setMsg("Camera ready — hold the ID barcode inside the box.");
        } catch {
          // Fallback: any camera / front camera (laptops)
          try {
            await inst.start({ facingMode: "user" }, config, onSuccess, () => {});
            if (!stop) setMsg("Camera ready (front) — hold the barcode steady in good light.");
          } catch {
            if (!stop) {
              setMsg(
                "Camera blocked or unavailable. Allow camera permission, or type the roll number.",
              );
            }
          }
        }
      } catch {
        if (!stop) setMsg("Scanner failed to load. Type the roll number instead.");
      }
    })();

    return () => {
      stop = true;
      void scanner?.stop().catch(() => {});
    };
  }, []);

  return (
    <div>
      <div
        ref={host}
        style={{
          minHeight: 240,
          overflow: "hidden",
          borderRadius: 12,
          border: "1px solid var(--line)",
          background: "#1c1915",
        }}
      />
      <p className="muted" style={{ marginTop: 8 }}>
        {msg}
      </p>
    </div>
  );
}
