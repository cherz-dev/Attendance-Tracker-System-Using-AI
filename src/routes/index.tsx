import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Authed } from "@/components/gate";
import { editScan, publishAbsentees, todayBoard, type Role } from "@/lib/attendance.functions";

export const Route = createFileRoute("/")({ component: Page });

function Page() {
  return <Authed>{(me) => <Board role={me.role} />}</Authed>;
}

function Board({ role }: { role: Role }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof todayBoard>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [reason, setReason] = useState("Class cut corrected by rep");

  async function load() {
    try {
      setData(await todayBoard());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const staff = role === "admin" || role === "teacher" || role === "rep";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Today</h1>
          <p className="text-sm text-muted">
            {data ? `${data.dayKey} · ${data.label} IST` : "Loading"} · Morning cut-off 8:30 · Absent
            list from 9:30 · After-break scan 11:25
          </p>
        </div>
        {staff && (
          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold"
              onClick={() =>
                publishAbsentees({ data: { kind: "morning" } }).then((r) => {
                  setNote(r.body);
                  void load();
                })
              }
            >
              Morning absentees
            </button>
            <button
              className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold"
              onClick={() =>
                publishAbsentees({ data: { kind: "after_break" } }).then((r) => {
                  setNote(r.body);
                  void load();
                })
              }
            >
              After-break list
            </button>
            <button
              className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold"
              onClick={() =>
                publishAbsentees({ data: { kind: "parents" } }).then((r) => {
                  setNote(r.body);
                  void load();
                })
              }
            >
              Parent alerts
            </button>
          </div>
        )}
      </div>
      {err && <p className="text-bad">{err}</p>}
      {note && (
        <pre className="whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 text-sm">
          {note}
        </pre>
      )}
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="px-3 py-2 font-semibold">Student</th>
              <th className="px-3 py-2 font-semibold">Morning</th>
              <th className="px-3 py-2 font-semibold">After break</th>
              <th className="px-3 py-2 font-semibold">Flag</th>
            </tr>
          </thead>
          <tbody>
            {(data?.rows ?? []).map((r) => (
              <tr key={r.rollNo} className="border-b border-line last:border-0">
                <td className="px-3 py-3">
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-muted">{r.rollNo}</div>
                </td>
                <td className="px-3 py-3">
                  <Pill value={r.overall} />
                </td>
                <td className="px-3 py-3">
                  <Pill value={r.afterStatus} />
                </td>
                <td className="px-3 py-3">
                  {r.suspicious ? (
                    <span className="font-semibold text-bad">Suspicious device</span>
                  ) : (
                    "\u2014"
                  )}
                </td>
              </tr>
            ))}
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-muted">
                  No students yet. Add them under People.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {staff && (
        <form
          className="grid gap-2 rounded-lg border border-line bg-surface p-4 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void editScan({
              data: {
                rollNo: String(fd.get("roll")),
                session: String(fd.get("session")) as "morning" | "after_break",
                status: String(fd.get("status")) as "present" | "late" | "absent",
                reason,
              },
            }).then(() => load());
          }}
        >
          <p className="sm:col-span-4 font-semibold">Correct one period</p>
          <input
            name="roll"
            required
            placeholder="Roll number"
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <select name="session" className="rounded-md border border-line bg-bg px-3 py-2">
            <option value="morning">Morning</option>
            <option value="after_break">After break</option>
          </select>
          <select name="status" className="rounded-md border border-line bg-bg px-3 py-2">
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
          </select>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <button className="rounded-md bg-primary px-3 py-2 font-semibold text-primary-fg sm:col-span-4">
            Save correction
          </button>
        </form>
      )}
      <section>
        <h2 className="font-display text-xl">Message outbox</h2>
        <p className="mb-2 text-sm text-muted">
          These are the WhatsApp texts the desk would send. A live Twilio number can be attached
          later; the wording and timing are already real.
        </p>
        <ul className="space-y-2">
          {(data?.messages ?? []).map((m) => (
            <li
              key={m.id}
              className="whitespace-pre-wrap rounded-lg border border-line bg-surface p-3 text-sm"
            >
              <span className="font-semibold uppercase text-primary">{m.kind}</span>
              {"\n"}
              {m.body}
            </li>
          ))}
          {data && data.messages.length === 0 && (
            <li className="text-sm text-muted">Nothing sent today.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

function Pill({ value }: { value: string }) {
  const tone =
    value === "present"
      ? "text-good"
      : value === "late"
        ? "text-warn"
        : value.includes("absent")
          ? "text-bad"
          : "text-muted";
  return <span className={`font-semibold ${tone}`}>{value.replaceAll("_", " ")}</span>;
}
