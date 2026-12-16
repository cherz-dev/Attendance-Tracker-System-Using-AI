import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { todayBoard } from "@/lib/attendance";
import { Shell } from "@/components/Shell";
import { LiveDashboard } from "@/components/LiveDashboard";
import { BoardActions } from "@/components/BoardActions";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/scan");

  let data;
  try {
    data = await todayBoard();
  } catch {
    return (
      <Shell name={user.name} role={user.role}>
        <p className="error">Database not ready. Set DATABASE_URL and run migrations/001_schema.sql in Neon.</p>
      </Shell>
    );
  }

  const staff = ["admin", "teacher", "rep"].includes(user.role);

  return (
    <Shell name={user.name} role={user.role}>
      <div className="stack">
        <div>
          <LiveDashboard rows={staff?data.rows:data.rows.filter(r=>r.rollNo===user.roll_no)} day={data.dayKey} activity={staff?data.activity:data.activity.filter(a=>a.roll_no===user.roll_no)} staff={staff} />
          <p className="muted">{data.dayKey} · {data.label} IST · Morning cut-off 8:30 · Absent from 9:30 · After-break 11:25</p>
        </div>
        {staff && <BoardActions />}
        {staff && <details className="dashboard-details"><summary>Full attendance register</summary><div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Student</th><th>Morning</th><th>After break</th><th>Flag</th></tr></thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.rollNo}>
                  <td><strong>{r.name}</strong><div className="muted">{r.rollNo}</div></td>
                  <td><Status value={r.overall} /></td>
                  <td><Status value={r.afterStatus} /></td>
                  <td>{r.suspicious ? <span className="bad">Suspicious device</span> : "—"}</td>
                </tr>
              ))}
              {data.rows.length === 0 && <tr><td colSpan={4} className="muted">No students yet. Add them under People.</td></tr>}
            </tbody>
          </table>
        </div></details>}
        {staff && <details className="dashboard-details"><summary>Attendance notices ({data.messages.length})</summary><section className="stack">
          {data.messages.map((m) => (
            <pre key={m.id} className="card" style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>
              <strong style={{ color: "var(--primary)" }}>{m.kind.toUpperCase()}</strong>
              {"\n"}{m.body}
            </pre>
          ))}
          {data.messages.length === 0 && <p className="muted">No notices today.</p>}
        </section></details>}
      </div>
    </Shell>
  );
}

function Status({ value }: { value: string }) {
  const cls = value === "present" ? "good" : value === "late" ? "warn" : value.includes("absent") ? "bad" : "muted";
  return <span className={cls}>{value.replaceAll("_", " ")}</span>;
}
