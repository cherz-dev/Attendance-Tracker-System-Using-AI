"use client";

import { useCallback, useRef, useState } from "react";
import { Scanner } from "./Scanner";

function deviceId() {
  const key = "hallmark-device";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

function normalizeRoll(raw: string) {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^\*+|\*+$/g, "")
    .replace(/\s+/g, "");
}

export function ScanClient() {
  const [roll, setRoll] = useState("");
  const [decoded, setDecoded] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const submit = useCallback(async (raw: string) => {
    const value = normalizeRoll(raw);
    if (!value) return;
    setDecoded(value);
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFlash(`Looking up ${value}…`);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: value, deviceId: deviceId() }),
      });
      const data = await res.json();
      if (!res.ok && !data.error) {
        setFlash("Server error. Check login and database.");
      } else if (data.error) {
        setFlash(
          data.error.includes("No active student")
            ? `Barcode text is "${value}". No student saved with that roll — add it under People.`
            : data.error,
        );
      } else if (data.duplicate) {
        setFlash(`${data.name} already scanned this session.`);
      } else if (data.ok === false) {
        setFlash(`Barcode text is "${value}". Add this roll under People first.`);
      } else {
        setFlash(
          `${data.name} (${data.roll}) · ${String(data.session).replace("_", " ")} · ${data.status}${data.suspicious ? " · SUSPICIOUS same device" : ""} · ${data.time}`,
        );
      }
    } catch {
      setFlash(`Read "${value}" but the server did not answer. Check internet / login.`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  return (
    <div className="grid2">
      <section>
        <h1 style={{ marginTop: 0 }}>Scan ID</h1>
        <p className="muted">
          Show any barcode. The encoded text appears immediately — same as a barcode reader app.
        </p>
        <Scanner onCode={(code) => void submit(code)} />
        {decoded && (
          <div className="card" style={{ marginTop: 12 }}>
            <div className="muted">Decoded barcode</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800, letterSpacing: "0.04em" }}>
              {decoded}
            </div>
          </div>
        )}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Type roll if camera misses</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(roll);
          }}
          style={{ display: "flex", gap: 8 }}
        >
          <input
            value={roll}
            onChange={(e) => setRoll(e.target.value)}
            placeholder="A24AID14"
            style={{ textTransform: "uppercase" }}
          />
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "…" : "Mark"}
          </button>
        </form>
        {flash && <p style={{ fontWeight: 600 }}>{flash}</p>}
        <p className="muted">
          Attendance is marked only if this exact text is saved under People as the roll number.
        </p>
      </section>
    </div>
  );
}
