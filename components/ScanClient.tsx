"use client";

import { useCallback, useRef, useState } from "react";
import { Scanner } from "./Scanner";
import { cleanBarcodeDisplay } from "@/lib/barcode";

function beep(ok:boolean){try{const ctx=new AudioContext();const o=ctx.createOscillator();const g=ctx.createGain();o.frequency.value=ok?880:220;g.gain.value=0.08;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.15);o.onended=()=>{void ctx.close();};}catch{}}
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
  const [decoded, setDecoded] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const submit = useCallback(async (raw: string) => {
    const value = cleanBarcodeDisplay(raw);
    if (!value) { setFlash("Invalid roll. Expected A24AID followed by the student number."); return; }
    if (busyRef.current) return;
    setDecoded(value);
    setRoll(value);
    busyRef.current = true;
    setBusy(true);
    setFlash("Checking attendance…");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw: value, deviceId: deviceId() }),
      });
      const data = await res.json();
      beep(res.ok && data.ok===true);
      if(data.ok===true)localStorage.setItem("hallmark-last-scan",String(Date.now()));
      if (!res.ok && !data.error) {
        setFlash("Server error. Check login and database.");
      } else if (data.error) {
        setFlash(
          data.error.includes("No active student")
            ? "Student not found. Add this roll under People."
            : "Attendance could not be saved. Check student record and server.",
        );
      } else if (data.duplicate) {
        setFlash(`${data.name} already scanned this session.`);
      } else if (data.ok === false) {
        setFlash("Student not found. Add this roll under People first.");
      } else {
        setFlash(
          `Attendance saved · ${data.status}${data.suspicious ? " · Suspicious device" : ""}`,
        );
      }
    } catch {
      beep(false);
      setFlash("Server did not answer. Check internet / login.");
    } finally {
      busyRef.current = false;
      setBusy(false);
      setRoll("");
    }
  }, []);

  return (
    <div className="grid2">
      <section>
        <h1 style={{ marginTop: 0 }}>Scan ID</h1>
        <p className="muted">
          Show the printed roll number below your college ID barcode. Only the class roll number is accepted.
        </p>
        <Scanner onCode={submit} />
        {decoded && (
          <div className="card" style={{ marginTop: 12 }}>
            <div className="muted">Last scanned roll number</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800, letterSpacing: "0.04em" }}>
              {decoded}
            </div>
          </div>
        )}
      </section>
      <section className="card stack scan-entry">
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
