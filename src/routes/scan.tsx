import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { Authed } from "@/components/gate";
import { Scanner } from "@/components/scanner";
import { recordScan } from "@/lib/attendance.functions";

export const Route = createFileRoute("/scan")({ component: Page });

function deviceId() {
  const key = "hallmark-device";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

function Page() {
  return (
    <Authed>
      {(me) =>
        me.role === "student" ? (
          <p>
            Scanning is for the teacher, admin, or class rep. Open the board to see your class, or
            My record if your roll is linked.
          </p>
        ) : (
          <ScanDesk />
        )
      }
    </Authed>
  );
}

function ScanDesk() {
  const [roll, setRoll] = useState("");
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (!value || busy) return;
      setBusy(true);
      try {
        const res = await recordScan({ data: { raw: value, deviceId: deviceId() } });
        if (!res.ok) setFlash(res.error);
        else if (res.duplicate) setFlash(`${res.name} already scanned this session just now.`);
        else
          setFlash(
            `${res.name} (${res.roll}) · ${res.session.replace("_", " ")} · ${res.status}${res.suspicious ? " · SUSPICIOUS same device" : ""} · ${res.time}`,
          );
      } catch (e) {
        setFlash(e instanceof Error ? e.message : "Scan failed");
      } finally {
        setBusy(false);
      }
    },
    [busy],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section>
        <h1 className="font-display text-3xl">Scan ID</h1>
        <p className="mb-3 text-sm text-muted">
          Phone or laptop webcam. The barcode only contains the roll number. The name comes from the
          student list.
        </p>
        <Scanner onCode={(code) => void submit(code)} />
      </section>
      <section className="rounded-lg border border-line bg-surface p-4">
        <h2 className="font-semibold">Type the roll if the camera misses</h2>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(roll);
          }}
        >
          <input
            value={roll}
            onChange={(e) => setRoll(e.target.value)}
            placeholder="A24AID14"
            className="min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-3 uppercase"
          />
          <button className="rounded-md bg-primary px-4 py-3 font-semibold text-primary-fg">
            Mark
          </button>
        </form>
        {flash && <p className="mt-4 text-sm font-semibold">{flash}</p>}
        <p className="mt-4 text-sm text-muted">
          Same browser scanning two different rolls within 15 minutes flags both as suspicious. That
          is the anti-proxy check.
        </p>
      </section>
    </div>
  );
}
