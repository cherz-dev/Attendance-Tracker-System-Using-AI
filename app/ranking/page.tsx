import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ranking } from "@/lib/attendance";
import { Shell } from "@/components/Shell";

export const dynamic = "force-dynamic";

export default async function RankingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const ranked = await ranking();

  return (
    <Shell name={user.name} role={user.role}>
      <div className="stack">
        <div>
          <h1 style={{ margin: 0 }}>Class ranking</h1>
          <p className="muted">
            Based on morning scans. Below 75% after 4 class days is marked risk.
          </p>
        </div>
        <ol className="card" style={{ margin: 0, padding: "0.5rem 0.5rem 0.5rem 1.5rem" }}>
          {ranked.map((r, i) => (
            <li
              key={r.rollNo}
              style={{
                padding: "0.5rem 0",
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span>
                {i + 1}. {r.name} · {r.rollNo}
              </span>
              <span style={{ fontWeight: 600 }}>
                {r.pct}%
                {r.risk ? <span className="bad"> risk</span> : null}
              </span>
            </li>
          ))}
          {ranked.length === 0 && <p className="muted">No data yet.</p>}
        </ol>
      </div>
    </Shell>
  );
}
