"use client";

import { useEffect, useRef, useState } from "react";

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [msg, setMsg] = useState("Point the camera at the ID barcode.");
  const last = useRef("");

  useEffect(() => {
    let stop = false;
    let scanner: { stop: () => Promise<void> } | null = null;
    (async () => {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (stop || !host.current) return;
      const id = "barcode-region";
      host.current.id = id;
      const inst = new Html5Qrcode(id, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.CODABAR,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        verbose: false,
      });
      scanner = inst;
      try {
        await inst.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 280, height: 120 } },
          (text) => {
            if (text && text !== last.current) {
              last.current = text;
              setMsg(`Read ${text}`);
              cb.current(text);
              window.setTimeout(() => {
                if (last.current === text) last.current = "";
              }, 2500);
            }
          },
          () => {},
        );
      } catch {
        setMsg("Camera blocked or missing. Type the roll number instead.");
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
          minHeight: 160,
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
