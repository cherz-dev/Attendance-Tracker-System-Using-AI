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
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const submit = useCallback(async (raw: string) => {
    const value = normalizeRoll(raw);
    if (!value || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFlash(`Checking ${value}…`);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: value, deviceId: deviceId() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setFlash(data.error || data.message || "Failed");
      } else if (data.duplicate) {
        setFlash(`${data.name} already scanned this session.`);
      } else if (data.ok === false) {
        setFlash(data.error || "Student not found. Add roll under People first.");
      } else {
        setFlash(
          `${data.name} (${data.roll}) · ${String(data.session).replace("_", " ")} · ${data.status}${data.suspicious ? " · SUSPICIOUS same device" : ""} · ${data.time}`,
        );
      }
    } catch {
      setFlash("Network / scan failed. Try typing the roll number.");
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
          Allow camera when the browser asks. Hold the barcode flat in good light. If nothing
          happens in a few seconds, type the roll number.
        </p>
        <Scanner onCode={(code) => void submit(code)} />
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
          Student must already be added under <strong>People</strong>. Same browser scanning two
          different rolls within 15 minutes flags both as suspicious.
        </p>
      </section>
    </div>
  );
}
