"use client";

import { useCallback, useState } from "react";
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

export function ScanClient() {
  const [roll, setRoll] = useState("");
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(async (raw: string) => {
    const value = raw.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: value, deviceId: deviceId() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) setFlash(data.error || "Failed");
      else if (data.duplicate) setFlash(`${data.name} already scanned this session.`);
      else
        setFlash(
          `${data.name} (${data.roll}) · ${String(data.session).replace("_", " ")} · ${data.status}${data.suspicious ? " · SUSPICIOUS same device" : ""} · ${data.time}`,
        );
    } catch {
      setFlash("Scan failed");
    } finally {
      setBusy(false);
    }
  }, [busy]);

  return (
    <div className="grid2">
      <section>
        <h1 style={{ marginTop: 0 }}>Scan ID</h1>
        <p className="muted">
          Phone or laptop webcam. Barcode = roll number only. Name comes from student list.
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
          <button className="btn" type="submit">
            Mark
          </button>
        </form>
        {flash && <p style={{ fontWeight: 600 }}>{flash}</p>}
        <p className="muted">
          Same browser scanning two different rolls within 15 minutes flags both as suspicious.
        </p>
      </section>
    </div>
  );
}
