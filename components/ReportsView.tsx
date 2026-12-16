"use client";

import { useEffect, useState } from "react";

type Row = {
  rollNo: string;
  name: string;
  present: number;
  late: number;
  absent: number;
  days: number;
  pct: number;
  risk: boolean;
  suspicious: boolean;
};
type Day = { day: string; present: number; late: number; absent: number };

function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export function ReportsView() {
  const end = todayIso();
  const start = end.slice(0, 8) + "01";
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(end);
  const [rows, setRows] = useState<Row[]>([]);
  const [byDay, setByDay] = useState<Day[]>([]);
  const [meta, setMeta] = useState({ classSize: 0, dayCount: 0 });
  const [error, setError] = useState<string | null>(null);

  async function load(a = from, b = to) {
    const res = await fetch(`/api/reports?from=${a}&to=${b}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not load report");
      return;
    }
    setError(null);
    setRows(data.rows);
    setByDay(data.byDay);
    setMeta({ classSize: data.classSize, dayCount: data.dayCount });
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function csv() {
    const head = "roll,name,present,late,absent,days,percent,risk\n";
    const body = rows
      .map((r) => `${r.rollNo},${r.name},${r.present},${r.late},${r.absent},${r.days},${r.pct},${r.risk}`)
      .join("\n");
    const blob = new Blob([head + body], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const atRisk = rows.filter((r) => r.risk).length;

  return (
    <div className="stack">
      <div>
        <h1 style={{ margin: 0 }}>Attendance report</h1>
        <p className="muted">Morning session. Present + late count as attended. Under 75% after 4 days is a risk.</p>
      </div>
      <form
        className="card"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <label className="stack" style={{ flex: 1 }}>
          <span className="muted">From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="stack" style={{ flex: 1 }}>
          <span className="muted">To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn" type="submit">Load</button>
        <button className="btn secondary" type="button" onClick={csv}>Download CSV</button>
      </form>
      {error && <p className="error">{error}</p>}
      <div className="grid2">
        <div className="card"><div className="muted">Class size</div><strong style={{ fontSize: "1.6rem" }}>{meta.classSize}</strong></div>
        <div className="card"><div className="muted">Days in range · below 75%</div><strong style={{ fontSize: "1.6rem" }}>{meta.dayCount} · {atRisk}</strong></div>
      </div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr><th>Student</th><th>Present</th><th>Late</th><th>Absent</th><th>%</th><th>Flag</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.rollNo}>
                <td><strong>{r.name}</strong><div className="muted">{r.rollNo}</div></td>
                <td className="good">{r.present}</td>
                <td className="warn">{r.late}</td>
                <td className="bad">{r.absent}</td>
                <td>{r.pct}%</td>
                <td>{r.risk ? <span className="bad">Below 75%</span> : r.suspicious ? <span className="warn">Suspicious</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card stack"><h2>Attendance trend</h2>{byDay.map(d=><div key={d.day}><small>{d.day}</small><div style={{display:"flex",height:14,borderRadius:8,overflow:"hidden"}}>{[[d.present,"#16a34a"],[d.late,"#d97706"],[d.absent,"#dc2626"]].map(([n,c])=><div key={String(c)} title={String(n)} style={{flex:Number(n),background:String(c)}}/>)}</div></div>)}<small>Green: present · Amber: late · Red: absent</small></div><div className="card"><h2>75% recovery calculator</h2>{rows.filter(r=>r.days>0&&r.pct<75).map(r=><p key={r.rollNo}>{r.name}: {Math.max(0,3*r.days-4*(r.present+r.late))} consecutive attended days needed</p>)}<small>Assumes every future class day is attended.</small></div><h2 style={{ margin: 0 }}>Day by day</h2>
      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Date</th><th>Present</th><th>Late</th><th>Not scanned</th></tr></thead>
          <tbody>
            {byDay.map((d) => (
              <tr key={d.day}><td>{d.day}</td><td>{d.present}</td><td>{d.late}</td><td>{d.absent}</td></tr>
            ))}
            {byDay.length === 0 && <tr><td colSpan={4} className="muted">No scans in this range.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
