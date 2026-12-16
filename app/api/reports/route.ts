import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: Request) {
  try {
    await requireUser(["admin", "teacher", "rep"]);
    const url = new URL(req.url);
    const from = url.searchParams.get("from") || "2000-01-01";
    const to = url.searchParams.get("to") || "2100-01-01";

    const students = await query<{ roll_no: string; name: string; course: string }>(
      `select roll_no, name, course from students where active = true order by roll_no`,
    );
    const days = await query<{ day_key: string }>(
      `select distinct day_key from scans where day_key >= $1 and day_key <= $2 order by day_key`,
      [from, to],
    );
    const scans = await query<{ roll_no: string; day_key: string; session: string; status: string; suspicious: boolean }>(
      `select distinct on (roll_no,day_key,session) roll_no, day_key, session, status, suspicious
       from scans where day_key >= $1 and day_key <= $2 order by roll_no,day_key,session,scanned_at desc,id desc`,
      [from, to],
    );

    const rows = students.map((s) => {
      const mine = scans.filter((x) => x.roll_no === s.roll_no && x.session === "morning");
      const present = mine.filter((x) => x.status === "present").length;
      const late = mine.filter((x) => x.status === "late").length;
      const absent = Math.max(0, days.length - present - late);
      const pct = days.length === 0 ? 100 : Math.round(((present + late) / days.length) * 100);
      return {
        rollNo: s.roll_no,
        name: s.name,
        course: s.course,
        present,
        late,
        absent,
        days: days.length,
        pct,
        risk: days.length >= 4 && pct < 75,
        suspicious: scans.some((x) => x.roll_no === s.roll_no && x.suspicious),
      };
    });

    const byDay = days.map((d) => {
      const morning = scans.filter((x) => x.day_key === d.day_key && x.session === "morning" && x.status !== "absent" && students.some(s=>s.roll_no===x.roll_no));
      return {
        day: d.day_key,
        present: morning.filter((x) => x.status === "present").length,
        late: morning.filter((x) => x.status === "late").length,
        absent: Math.max(0, students.length - morning.length),
      };
    });

    return NextResponse.json({
      from,
      to,
      classSize: students.length,
      dayCount: days.length,
      rows,
      byDay,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
