import {notifyTelegram} from "./telegram";
import { query } from "./db";
import type { User } from "./auth";
import { barcodeCandidates } from "./barcode";

export function istParts(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    dayKey: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    label: `${get("hour")}:${get("minute")}`,
  };
}

export function classify(minutes: number) {
  if (minutes < 11 * 60 + 25) {
    return {
      session: "morning" as const,
      status: minutes > 8 * 60 + 30 ? ("late" as const) : ("present" as const),
    };
  }
  return {
    session: "after_break" as const,
    status: minutes > 11 * 60 + 40 ? ("late" as const) : ("present" as const),
  };
}

async function resolveStudent(raw: string) {
  const candidates = barcodeCandidates(raw);
  if (candidates.length === 0) return null;

  // Exact match any candidate
  for (const roll of candidates) {
    const found = await query<{ roll_no: string; name: string }>(
      `select roll_no, name from students where roll_no = $1 and active = true`,
      [roll],
    );
    if (found[0]) return found[0];
  }

  // No fuzzy "contains / endsWith" matching: a wrongly decoded string that merely CONTAINS
  // some roll would silently mark the wrong student. Exact match only.
  return null;
}

export async function recordScan(raw: string, deviceId: string, user: User) {
  const found = await resolveStudent(raw);
  if (!found) {
    const shown = barcodeCandidates(raw)[0] || raw.trim().toUpperCase();
    return { ok: false as const, error: `No active student for ${shown}` };
  }
  const roll = found.roll_no;

  const clock = istParts();
  const cls = classify(clock.minutes);

  const dup = await query<{ id: number }>(
    `select id from scans
     where roll_no = $1 and day_key = $2 and session = $3
       limit 1`,
    [roll, clock.dayKey, cls.session],
  );
  if (dup[0]) {
    return {
      ok: true as const,
      duplicate: true,
      name: found.name,
      roll,
      status: cls.status,
      session: cls.session,
      suspicious: false,
      time: clock.label,
    };
  }

  const others = await query<{ roll_no: string }>(
    `select distinct roll_no from scans
     where device_id = $1 and roll_no <> $2
       and scanned_at > now() - interval '15 minutes'`,
    [deviceId, roll],
  );
  const suspicious = others.length > 0;

  await query(
    `insert into scans (roll_no, session, status, device_id, suspicious, day_key)
     values ($1, $2, $3, $4, $5, $6)`,
    [roll, cls.session, cls.status, deviceId, suspicious, clock.dayKey],
  );

  if (suspicious) {
    await query(
      `update scans set suspicious = true
       where device_id = $1 and scanned_at > now() - interval '15 minutes'`,
      [deviceId],
    );
  }

  await notifyTelegram("Attendance "+cls.status,roll+" · "+cls.session+(suspicious?" · suspicious scan":""));
  if (cls.status === "late") {
    const body = `Late for the class: ${found.name} (${roll}) at ${clock.label} IST`;
    await query(
      `insert into outbox (kind, body, day_key, created_by) values ('late', $1, $2, $3)`,
      [body, clock.dayKey, user.email],
    );
  }

  return {
    ok: true as const,
    duplicate: false,
    name: found.name,
    roll,
    status: cls.status,
    session: cls.session,
    suspicious,
    time: clock.label,
  };
}

export async function todayBoard() {
  const clock = istParts();
  const students = await query<{ roll_no: string; name: string; parent_phone: string | null }>(
    `select roll_no, name, parent_phone from students where active = true order by roll_no`,
  );
  const scans = await query<{
    id: number;
    roll_no: string;
    session: string;
    status: string;
    suspicious: boolean;
  }>(
    `select id, roll_no, session, status, suspicious from scans where day_key = $1 order by scanned_at desc,id desc`,
    [clock.dayKey],
  );

  const rows = students.map((s) => {
    const mine = scans.filter((x) => x.roll_no === s.roll_no);
    const morning = mine.find((x) => x.session === "morning");
    const after = mine.find((x) => x.session === "after_break");
    let overall = "not_yet";
    if (morning) overall = morning.status;
    else if (clock.minutes >= 9 * 60 + 30) overall = "absent";
    let afterStatus = "not_yet";
    if (after) afterStatus = after.status;
    else if (clock.minutes >= 11 * 60 + 40) afterStatus = "after_break_absent";
    return {
      rollNo: s.roll_no,
      name: s.name,
      overall,
      afterStatus,
      suspicious: mine.some((x) => x.suspicious),
    };
  });

  const messages = await query<{ id: number; kind: string; body: string }>(
    `select id, kind, body from outbox where day_key = $1 order by id desc limit 40`,
    [clock.dayKey],
  );

  const activity=await query<{id:number;roll_no:string;name:string;status:string;session:string;scanned_at:string;edited_by:string|null}>(`select s.id,s.roll_no,st.name,s.status,s.session,s.scanned_at::text,s.edited_by from scans s join students st on st.roll_no=s.roll_no where s.day_key=$1 order by s.scanned_at desc,s.id desc limit 15`,[clock.dayKey]);
  return { dayKey: clock.dayKey, label: clock.label, rows, messages, activity };
}

export async function publishAbsentees(
  kind: "morning" | "after_break",
  user: User,
) {
  const clock = istParts();
  const students = await query<{ roll_no: string; name: string }>(
    `select roll_no, name from students where active = true order by roll_no`,
  );
  const scans = await query<{ roll_no: string; session: string; status:string }>(
    `select distinct on (roll_no,session) roll_no, session,status from scans where day_key = $1 order by roll_no,session,scanned_at desc,id desc`,
    [clock.dayKey],
  );
  const session = kind === "morning" ? "morning" : "after_break";
  const lines: string[] = [];
  for (const s of students) {
    if (!scans.some((x) => x.roll_no === s.roll_no && x.session === session && x.status !== "absent")) {
      lines.push(`${s.name} (${s.roll_no})`);
    }
  }
  const title = kind === "morning" ? "Today absentees" : "After break absentees";
  const body = lines.length ? `${title}:\n${lines.join("\n")}` : `${title}: none`;
  await query(
    `insert into outbox (kind, body, day_key, created_by) values ($1, $2, $3, $4)`,
    [kind, body, clock.dayKey, user.email],
  );
  await notifyTelegram("Absentee report",kind+" · "+lines.length+" absent");
  return { body };
}

export async function listStudents() {
  return query<{
    id: number;
    roll_no: string;
    name: string;
    course: string;
    parent_phone: string | null;
  }>(`select id, roll_no, name, course, parent_phone from students where active = true order by roll_no`);
}

export async function saveStudent(data: {
  rollNo: string;
  name: string;
  course: string;
  parentPhone?: string;
}) {
  const roll = data.rollNo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  await query(
    `insert into students (roll_no, name, course, parent_phone)
     values ($1, $2, $3, $4)
     on conflict (roll_no) do update set
       name = excluded.name,
       course = excluded.course,
       parent_phone = excluded.parent_phone,
       active = true`,
    [roll, data.name.trim(), data.course.trim(), data.parentPhone?.trim() || null],
  );
  return { roll };
}

export async function ranking() {
  const students = await query<{ roll_no: string; name: string }>(
    `select roll_no, name from students where active = true order by roll_no`,
  );
  const days = await query<{ day_key: string }>(
    `select distinct day_key from scans order by day_key`,
  );
  const morning = await query<{ roll_no: string; day_key: string; status: string }>(
    `select distinct on (roll_no, day_key) roll_no, day_key, status
     from scans where session = 'morning'
     order by roll_no, day_key, scanned_at desc`,
  );
  const ranked = students.map((s) => {
    const mine = morning.filter((m) => m.roll_no === s.roll_no);
    const presentDays = mine.filter(
      (m) => m.status === "present" || m.status === "late",
    ).length;
    const total = days.length;
    const pct = total === 0 ? 100 : Math.round((presentDays / total) * 100);
    return {
      rollNo: s.roll_no,
      name: s.name,
      pct,
      presentDays,
      total,
      risk: total >= 4 && pct < 75,
    };
  });
  ranked.sort((a, b) => b.pct - a.pct || a.rollNo.localeCompare(b.rollNo));
  return ranked;
}
