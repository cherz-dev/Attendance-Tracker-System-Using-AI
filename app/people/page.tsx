import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listStudents } from "@/lib/attendance";
import { Shell } from "@/components/Shell";
import { AddStudentForm } from "@/components/AddStudentForm";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const students = await listStudents();

  return (
    <Shell name={user.name} role={user.role}>
      <div className="stack">
        <div>
          <h1 style={{ margin: 0 }}>People</h1>
          <p className="muted">
            Roll numbers must match the barcode text (example: A24AID14), without stars.
          </p>
        </div>
        {user.role === "admin" && <AddStudentForm />}
        <ul className="card" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {students.map((s) => (
            <li
              key={s.id}
              style={{
                padding: "0.75rem",
                borderBottom: "1px solid var(--line)",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <span>
                <strong>{s.name}</strong> · {s.roll_no}
              </span>
              <span className="muted">
                {s.course}
                {s.parent_phone ? ` · ${s.parent_phone}` : ""}
              </span>
            </li>
          ))}
          {students.length === 0 && (
            <li className="muted" style={{ padding: "1rem" }}>
              No students saved.
            </li>
          )}
        </ul>
      </div>
    </Shell>
  );
}
