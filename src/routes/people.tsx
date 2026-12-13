import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Authed } from "@/components/gate";
import { listDirectory, saveStudent, setMember, type Role } from "@/lib/attendance.functions";

export const Route = createFileRoute("/people")({ component: Page });

function Page() {
  return <Authed>{(me) => <People role={me.role} />}</Authed>;
}

function People({ role }: { role: Role }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof listDirectory>> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    setData(await listDirectory());
  }
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">People</h1>
        <p className="text-sm text-muted">
          Roll numbers must match the barcode text under the ID, without the stars. Example:
          A24AID14.
        </p>
      </div>
      {role === "admin" && (
        <form
          className="grid gap-2 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void saveStudent({
              data: {
                rollNo: String(fd.get("roll")),
                name: String(fd.get("name")),
                course: String(fd.get("course") || "B.Sc Artificial Intelligence"),
                parentPhone: String(fd.get("phone") || ""),
              },
            })
              .then((r) => {
                setMsg(`Saved ${r.roll}`);
                e.currentTarget.reset();
                void load();
              })
              .catch((err: unknown) => setMsg(err instanceof Error ? err.message : "Save failed"));
          }}
        >
          <input
            name="roll"
            required
            placeholder="Roll number"
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <input
            name="name"
            required
            placeholder="Student name"
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <input
            name="course"
            placeholder="Course"
            defaultValue="B.Sc Artificial Intelligence"
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <input
            name="phone"
            placeholder="Parent phone (optional)"
            className="rounded-md border border-line bg-bg px-3 py-2"
          />
          <button className="rounded-md bg-primary px-3 py-2 font-semibold text-primary-fg sm:col-span-2">
            Save student
          </button>
        </form>
      )}
      {msg && <p className="text-sm font-semibold">{msg}</p>}
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {(data?.students ?? []).map((s) => (
          <li key={s.id} className="flex flex-wrap justify-between gap-2 px-3 py-3 text-sm">
            <span>
              <strong>{s.name}</strong> · {s.roll_no}
            </span>
            <span className="text-muted">
              {s.course}
              {s.parent_phone ? ` · ${s.parent_phone}` : ""}
            </span>
          </li>
        ))}
        {data && data.students.length === 0 && (
          <li className="px-3 py-6 text-sm text-muted">No students saved.</li>
        )}
      </ul>
      {role === "admin" && (
        <section className="space-y-2">
          <h2 className="font-display text-xl">Accounts</h2>
          <p className="text-sm text-muted">
            Promote a signed-in classmate to teacher or class rep. Link a student account to a roll
            number so My record opens their history.
          </p>
          {(data?.people ?? []).map((p) => (
            <form
              key={p.user_id}
              className="grid gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void setMember({
                  data: {
                    userId: p.user_id,
                    role: String(fd.get("role")) as Role,
                    rollNo: String(fd.get("roll") || ""),
                  },
                }).then(() => load());
              }}
            >
              <div className="text-sm sm:col-span-4">
                <strong>{p.name || "Unnamed"}</strong>
                <span className="text-muted"> · {p.email || p.user_id}</span>
              </div>
              <select
                name="role"
                defaultValue={p.role}
                className="rounded-md border border-line bg-bg px-2 py-2"
              >
                <option value="admin">admin</option>
                <option value="teacher">teacher</option>
                <option value="rep">rep</option>
                <option value="student">student</option>
              </select>
              <input
                name="roll"
                defaultValue={p.roll_no ?? ""}
                placeholder="Linked roll"
                className="rounded-md border border-line bg-bg px-2 py-2 sm:col-span-2"
              />
              <button className="rounded-md bg-ink px-3 py-2 font-semibold text-surface">
                Update
              </button>
            </form>
          ))}
        </section>
      )}
    </div>
  );
}
