import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Authed } from "@/components/gate";
import { insights } from "@/lib/attendance.functions";

export const Route = createFileRoute("/mine")({ component: Page });

function Page() {
  return <Authed>{() => <Mine />}</Authed>;
}

function Mine() {
  const [data, setData] = useState<Awaited<ReturnType<typeof insights>> | null>(null);
  useEffect(() => {
    void insights().then(setData);
  }, []);
  if (!data) return <p className="text-muted">Loading records…</p>;
  const top = data.ranked.slice(0, 8).map((r, i) => ({ ...r, rank: i + 1 }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Records</h1>
        <p className="text-sm text-muted">
          Percentage uses morning scans across every day that has at least one scan. Below 75% after
          four class days is a risk. Three latest class days with no morning scan is a sudden
          absence.
        </p>
      </div>
      {data.mine ? (
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-muted">Your linked roll {data.mine.rollNo}</p>
          <p className="font-display text-4xl">{data.mine.pct}%</p>
          <p className="text-sm">
            {data.mine.presentDays} present or late days of {data.mine.total}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted">
          No roll linked to this login. An admin can attach one under People.
        </p>
      )}
      <div className="h-56 rounded-lg border border-line bg-surface p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={top}>
            <XAxis dataKey="rollNo" tick={{ fontSize: 11 }} interval={0} />
            <YAxis domain={[0, 100]} width={32} />
            <Bar dataKey="pct" fill="#9a3412" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ol className="space-y-2">
        {data.ranked.map((r, i) => (
          <li
            key={r.rollNo}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            <span>
              <strong>{i + 1}.</strong> {r.name} · {r.rollNo}
            </span>
            <span className="font-semibold">
              {r.pct}%
              {r.risk ? <span className="ml-2 text-bad">risk</span> : null}
              {r.sudden ? <span className="ml-2 text-warn">3-day gap</span> : null}
            </span>
          </li>
        ))}
      </ol>
      {data.history.length > 0 && (
        <ul className="text-sm">
          {data.history.map((h, i) => (
            <li key={i}>
              {h.day_key} · {h.session} · {h.status}
            </li>
          ))}
        </ul>
      )}
      {data.log.length > 0 && (
        <section>
          <h2 className="font-display text-xl">Recent activity</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {data.log.map((l, i) => (
              <li key={i}>
                {l.action}: {l.detail}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
