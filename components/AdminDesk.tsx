"use client";

import { useEffect, useState } from "react";

type Member = {
  id: number;
  email: string;
  name: string;
  role: string;
  roll_no: string | null;
};
type Student = {
  id: number;
  roll_no: string;
  name: string;
  course: string;
  parent_phone: string | null;
};
type Scan = {
  id: number;
  roll_no: string;
  session: string;
  status: string;
  suspicious: boolean;
  day_key: string;
};
type Counts = { students: string; scans: string; users: string; messages: string };

export function AdminDesk() {
  const [users, setUsers] = useState<Member[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");

  async function load() {
    const res = await fetch("/api/admin");
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not load admin data");
      return;
    }
    setUsers(data.users);
    setStudents(data.students);
    setScans(data.scans);
    setCounts(data.counts);
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(body: Record<string, unknown>) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setMsg(res.ok ? "Saved." : data.error || "Failed");
    if (res.ok) {
      setConfirm("");
      await load();
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 style={{ margin: 0 }}>Admin control</h1>
        <p className="muted">
          Change roles, remove people, inspect scans, or wipe data. Your own admin login cannot be
          deleted.
        </p>
      </div>
      {counts && (
        <div className="grid2">
          <div className="card">
            <div className="muted">Students</div>
            <strong style={{ fontSize: "1.6rem" }}>{counts.students}</strong>
          </div>
          <div className="card">
            <div className="muted">Scans · members · messages</div>
            <strong>
              {counts.scans} · {counts.users} · {counts.messages}
            </strong>
          </div>
        </div>
      )}
      {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}

      <section className="stack">
        <h2 style={{ margin: 0 }}>Members</h2>
        
        {users.map((u) => (
          <form
            key={u.id}
            className="card"
            style={{ display: "grid", gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              void act({
                action: "setRole",
                id: u.id,
                role: String(fd.get("role")),
                rollNo: String(fd.get("roll") || ""),
              });
            }}
          >
            <div>
              <strong>{u.name}</strong>
              <div className="muted">
                {u.email} · #{u.id}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select name="role" defaultValue={u.role} style={{ maxWidth: 160 }}>
                <option value="admin">admin</option>
                <option value="teacher">teacher</option>
                <option value="rep">rep</option>
                <option value="student">student</option>
              </select>
              <input
                name="roll"
                defaultValue={u.roll_no ?? ""}
                placeholder="Linked roll"
                style={{ maxWidth: 180 }}
              />
              <button className="btn" type="submit">
                Save
              </button>
              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  if (window.confirm(`Remove ${u.email}?`)) void act({ action: "deleteUser", id: u.id });
                }}
              >
                Remove
              </button>
            </div>
          </form>
        ))}
      </section>

      <section className="stack">
        <h2 style={{ margin: 0 }}>Students on the roll</h2>
        {students.map((s) => (
          <div key={s.id} className="card" style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div>
              <strong>{s.name}</strong> · {s.roll_no}
              <div className="muted">
                {s.course}
                {s.parent_phone ? ` · ${s.parent_phone}` : ""}
              </div>
            </div>
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                if (window.confirm(`Delete ${s.roll_no}?`)) void act({ action: "deleteStudent", id: s.id });
              }}
            >
              Delete
            </button>
          </div>
        ))}
        {students.length === 0 && <p className="muted">No students.</p>}
      </section>

      <section className="stack">
        <h2 style={{ margin: 0 }}>Latest scans</h2>
        <ul className="card" style={{ margin: 0 }}>
          {scans.map((s) => (
            <li key={s.id}>
              {s.day_key} · {s.roll_no} · {s.session} · {s.status}
              {s.suspicious ? " · suspicious" : ""}
            </li>
          ))}
          {scans.length === 0 && <li className="muted">No scans yet.</li>}
        </ul>
      </section>

      <section className="card stack">
        <h2 style={{ margin: 0 }}>Danger zone</h2>
        <p className="muted">Type DELETE, then pick what to erase. Admins stay if you wipe members or all.</p>
        <input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Type DELETE"
        />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(
            [
              ["scans", "Wipe scans"],
              ["messages", "Wipe messages"],
              ["students", "Wipe students"],
              ["members", "Remove non-admins"],
              ["all", "Wipe everything except me"],
            ] as const
          ).map(([scope, label]) => (
            <button
              key={scope}
              className="btn secondary"
              type="button"
              onClick={() => void act({ action: "wipe", scope, confirm })}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
