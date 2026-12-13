import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";

export type Role = "admin" | "teacher" | "rep" | "student";

export type Profile = {
  userId: string;
  email: string | null;
  name: string | null;
  role: Role;
  rollNo: string | null;
};

type Sql = Awaited<ReturnType<typeof getSql>>;

function istParts(d = new Date()) {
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

function classify(minutes: number) {
  if (minutes < 11 * 60 + 25) {
    return { session: "morning" as const, status: minutes > 8 * 60 + 30 ? "late" : "present" };
  }
  return { session: "after_break" as const, status: minutes > 11 * 60 + 40 ? "late" : "present" };
}

async function loadProfile(sql: Sql, userId: string): Promise<Profile | null> {
  const rows = await sql<{
    user_id: string;
    email: string | null;
    name: string | null;
    role: Role;
    roll_no: string | null;
  }>`select user_id, email, name, role, roll_no from profiles where user_id = ${userId}`;
  const r = rows[0];
  if (!r) return null;
  return { userId: r.user_id, email: r.email, name: r.name, role: r.role, rollNo: r.roll_no };
}

async function audit(sql: Sql, actor: string, action: string, detail: string) {
  await sql`insert into audit_log (actor, action, detail) values (${actor}, ${action}, ${detail})`;
}

export const ensureProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ email: z.string().nullable(), name: z.string().nullable() }))
  .handler(async ({ context, data }): Promise<Profile> => {
    const sql = await getSql();
    const existing = await loadProfile(sql, context.userId);
    if (existing) return existing;
    const admins = await sql<{ n: number }>`select count(*)::int as n from profiles where role = 'admin'`;
    const role: Role = (admins[0]?.n ?? 0) === 0 ? "admin" : "student";
    await sql`insert into profiles (user_id, email, name, role) values (${context.userId}, ${data.email}, ${data.name}, ${role})`;
    await audit(sql, context.userId, "join", `Joined as ${role}`);
    const created = await loadProfile(sql, context.userId);
    if (!created) throw new Error("Profile missing");
    return created;
  });

async function requireRole(sql: Sql, userId: string, roles: Role[]) {
  const p = await loadProfile(sql, userId);
  if (!p || !roles.includes(p.role)) throw new Error("Not allowed");
  return p;
}

export const listDirectory = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin", "teacher", "rep", "student"]);
    const students = await sql<{
      id: number;
      roll_no: string;
      name: string;
      course: string;
      parent_phone: string | null;
      active: boolean;
    }>`select id, roll_no, name, course, parent_phone, active from students order by roll_no`;
    const people =
      me.role === "admin"
        ? await sql<{
            user_id: string;
            email: string | null;
            name: string | null;
            role: Role;
            roll_no: string | null;
          }>`select user_id, email, name, role, roll_no from profiles order by created_at`
        : [];
    return { me, students, people };
  });

export const saveStudent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      rollNo: z.string().min(3).max(20),
      name: z.string().min(2).max(80),
      course: z.string().min(2).max(80),
      parentPhone: z.string().max(20).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin"]);
    const roll = data.rollNo.trim().toUpperCase().replace(/^\*|\*$/g, "");
    await sql`
      insert into students (roll_no, name, course, parent_phone, created_by)
      values (${roll}, ${data.name.trim()}, ${data.course.trim()}, ${data.parentPhone?.trim() || null}, ${me.userId})
      on conflict (roll_no) do update set
        name = excluded.name,
        course = excluded.course,
        parent_phone = excluded.parent_phone,
        active = true
    `;
    await audit(sql, me.userId, "student", `Saved ${roll}`);
    return { ok: true, roll };
  });

export const setMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      userId: z.string().min(1),
      role: z.enum(["admin", "teacher", "rep", "student"]),
      rollNo: z.string().max(20).optional(),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin"]);
    if (data.userId === me.userId && data.role !== "admin") {
      const admins = await sql<{ n: number }>`select count(*)::int as n from profiles where role = 'admin'`;
      if ((admins[0]?.n ?? 0) <= 1) throw new Error("Keep at least one admin");
    }
    const roll = data.rollNo?.trim().toUpperCase() || null;
    await sql`update profiles set role = ${data.role}, roll_no = ${roll} where user_id = ${data.userId}`;
    await audit(sql, me.userId, "role", `Set ${data.userId} to ${data.role}`);
    return { ok: true };
  });

export const recordScan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ raw: z.string().min(2).max(64), deviceId: z.string().min(8).max(80) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin", "teacher", "rep"]);
    const roll = data.raw.trim().toUpperCase().replace(/^\*|\*$/g, "").replace(/\s/g, "");
    const found = await sql<{ roll_no: string; name: string }>`
      select roll_no, name from students where roll_no = ${roll} and active = true`;
    if (!found[0]) return { ok: false as const, error: `No active student for ${roll}` };
    const clock = istParts();
    const cls = classify(clock.minutes);
    const dup = await sql<{ id: number }>`
      select id from scans
      where roll_no = ${roll} and day_key = ${clock.dayKey} and session = ${cls.session}
        and scanned_at > now() - interval '2 minutes'
      limit 1`;
    if (dup[0]) {
      return {
        ok: true as const,
        duplicate: true,
        name: found[0].name,
        roll,
        status: cls.status,
        session: cls.session,
        suspicious: false,
      };
    }
    const others = await sql<{ roll_no: string }>`
      select distinct roll_no from scans
      where device_id = ${data.deviceId}
        and roll_no <> ${roll}
        and scanned_at > now() - interval '15 minutes'`;
    const suspicious = others.length > 0;
    await sql`
      insert into scans (roll_no, session, status, device_id, suspicious, day_key)
      values (${roll}, ${cls.session}, ${cls.status}, ${data.deviceId}, ${suspicious}, ${clock.dayKey})`;
    if (suspicious) {
      await sql`
        update scans set suspicious = true
        where device_id = ${data.deviceId} and scanned_at > now() - interval '15 minutes'`;
    }
    if (cls.status === "late") {
      const body = `Late for the class: ${found[0].name} (${roll}) at ${clock.label} IST`;
      await sql`insert into outbox (kind, body, day_key, created_by) values ('late', ${body}, ${clock.dayKey}, ${me.userId})`;
    }
    await audit(
      sql,
      me.userId,
      "scan",
      `${roll} ${cls.session} ${cls.status}${suspicious ? " suspicious" : ""}`,
    );
    return {
      ok: true as const,
      duplicate: false,
      name: found[0].name,
      roll,
      status: cls.status,
      session: cls.session,
      suspicious,
      time: clock.label,
    };
  });

type RowStatus = "present" | "late" | "absent" | "after_break_absent" | "not_yet";

export const todayBoard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await requireRole(sql, context.userId, ["admin", "teacher", "rep", "student"]);
    const clock = istParts();
    const students = await sql<{ roll_no: string; name: string; parent_phone: string | null }>`
      select roll_no, name, parent_phone from students where active = true order by roll_no`;
    const scans = await sql<{
      id: number;
      roll_no: string;
      session: string;
      status: string;
      suspicious: boolean;
      note: string | null;
      edit_reason: string | null;
    }>`
      select id, roll_no, session, status, suspicious, note, edit_reason
      from scans where day_key = ${clock.dayKey} order by scanned_at desc`;
    const rows = students.map((s) => {
      const mine = scans.filter((x) => x.roll_no === s.roll_no);
      const morning = mine.find((x) => x.session === "morning");
      const after = mine.find((x) => x.session === "after_break");
      let overall: RowStatus = "not_yet";
      if (morning) overall = morning.status === "late" ? "late" : "present";
      else if (clock.minutes >= 9 * 60 + 30) overall = "absent";
      let afterStatus: RowStatus = "not_yet";
      if (clock.minutes < 11 * 60 + 25) afterStatus = "not_yet";
      else if (after) afterStatus = after.status === "late" ? "late" : "present";
      else if (clock.minutes >= 11 * 60 + 40) afterStatus = "after_break_absent";
      return {
        rollNo: s.roll_no,
        name: s.name,
        parentPhone: s.parent_phone,
        morning: morning ? (morning.status as "present" | "late") : null,
        after: after ? (after.status as "present" | "late") : null,
        overall,
        afterStatus,
        suspicious: mine.some((x) => x.suspicious),
        morningId: morning?.id ?? null,
        afterId: after?.id ?? null,
      };
    });
    const messages = await sql<{ id: number; kind: string; body: string; created_at: string }>`
      select id, kind, body, created_at::text as created_at from outbox where day_key = ${clock.dayKey} order by id desc limit 40`;
    return { dayKey: clock.dayKey, label: clock.label, minutes: clock.minutes, rows, messages };
  });

export const publishAbsentees = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ kind: z.enum(["morning", "after_break", "parents"]) }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin", "teacher", "rep"]);
    const clock = istParts();
    const students = await sql<{ roll_no: string; name: string; parent_phone: string | null }>`
      select roll_no, name, parent_phone from students where active = true order by roll_no`;
    const scans = await sql<{ roll_no: string; session: string }>`
      select roll_no, session from scans where day_key = ${clock.dayKey}`;
    const lines: string[] = [];
    if (data.kind === "morning") {
      for (const s of students) {
        if (!scans.some((x) => x.roll_no === s.roll_no && x.session === "morning")) {
          lines.push(`${s.name} (${s.roll_no})`);
        }
      }
      const body = lines.length ? `Today absentees:\n${lines.join("\n")}` : "Today absentees: none";
      await sql`insert into outbox (kind, body, day_key, created_by) values ('morning', ${body}, ${clock.dayKey}, ${me.userId})`;
      return { body };
    }
    if (data.kind === "after_break") {
      for (const s of students) {
        if (!scans.some((x) => x.roll_no === s.roll_no && x.session === "after_break")) {
          lines.push(`${s.name} (${s.roll_no})`);
        }
      }
      const body = lines.length
        ? `After break absentees:\n${lines.join("\n")}`
        : "After break absentees: none";
      await sql`insert into outbox (kind, body, day_key, created_by) values ('after_break', ${body}, ${clock.dayKey}, ${me.userId})`;
      return { body };
    }
    const parentLines: string[] = [];
    for (const s of students) {
      if (!s.parent_phone) continue;
      const days = await sql<{ day_key: string }>`select distinct day_key from scans order by day_key`;
      if (days.length < 4) continue;
      let miss = 0;
      let seen = 0;
      for (const d of days) {
        seen += 1;
        const hit = await sql<{ n: number }>`
          select count(*)::int as n from scans where day_key = ${d.day_key} and roll_no = ${s.roll_no} and session = 'morning'`;
        if ((hit[0]?.n ?? 0) === 0) miss += 1;
      }
      const pct = Math.round(((seen - miss) / seen) * 100);
      if (pct < 75) parentLines.push(`${s.name} (${s.roll_no}) ${pct}% → parent ${s.parent_phone}`);
    }
    const body = parentLines.length
      ? `Parent alerts (below 75%):\n${parentLines.join("\n")}`
      : "Parent alerts: nobody under 75% yet (need a few class days).";
    await sql`insert into outbox (kind, body, day_key, created_by) values ('parents', ${body}, ${clock.dayKey}, ${me.userId})`;
    return { body };
  });

export const editScan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      rollNo: z.string(),
      session: z.enum(["morning", "after_break"]),
      status: z.enum(["present", "late", "absent"]),
      reason: z.string().min(3).max(160),
    }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin", "teacher", "rep"]);
    const clock = istParts();
    const roll = data.rollNo.trim().toUpperCase();
    if (data.status === "absent") {
      await sql`delete from scans where roll_no = ${roll} and day_key = ${clock.dayKey} and session = ${data.session}`;
    } else {
      const existing = await sql<{ id: number }>`
        select id from scans where roll_no = ${roll} and day_key = ${clock.dayKey} and session = ${data.session} order by id desc limit 1`;
      if (existing[0]) {
        await sql`
          update scans set status = ${data.status}, edit_reason = ${data.reason}, edited_by = ${me.userId}, note = 'edited'
          where id = ${existing[0].id}`;
      } else {
        await sql`
          insert into scans (roll_no, session, status, device_id, day_key, edited_by, edit_reason, note)
          values (${roll}, ${data.session}, ${data.status}, 'manual-edit', ${clock.dayKey}, ${me.userId}, ${data.reason}, 'edited')`;
      }
    }
    await audit(sql, me.userId, "edit", `${roll} ${data.session} → ${data.status}: ${data.reason}`);
    return { ok: true };
  });

export const insights = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const me = await requireRole(sql, context.userId, ["admin", "teacher", "rep", "student"]);
    const students = await sql<{ roll_no: string; name: string }>`select roll_no, name from students where active = true order by roll_no`;
    const days = await sql<{ day_key: string }>`select distinct day_key from scans order by day_key`;
    const morning = await sql<{ roll_no: string; day_key: string; status: string }>`
      select distinct on (roll_no, day_key) roll_no, day_key, status
      from scans where session = 'morning'
      order by roll_no, day_key, scanned_at desc`;
    const ranked = students.map((s) => {
      const mine = morning.filter((m) => m.roll_no === s.roll_no);
      const presentDays = mine.filter((m) => m.status === "present" || m.status === "late").length;
      const total = days.length;
      const pct = total === 0 ? 100 : Math.round((presentDays / total) * 100);
      const recent = days.slice(-3);
      const sudden = recent.length === 3 && recent.every((d) => !mine.some((m) => m.day_key === d.day_key));
      return {
        rollNo: s.roll_no,
        name: s.name,
        pct,
        presentDays,
        total,
        sudden,
        risk: total >= 4 && pct < 75,
      };
    });
    ranked.sort((a, b) => b.pct - a.pct || a.rollNo.localeCompare(b.rollNo));
    const mine = me.rollNo ? ranked.find((r) => r.rollNo === me.rollNo) ?? null : null;
    const history = me.rollNo
      ? await sql<{ day_key: string; session: string; status: string }>`
          select day_key, session, status from scans where roll_no = ${me.rollNo} order by day_key desc, session limit 40`
      : [];
    const log =
      me.role === "student"
        ? []
        : await sql<{ action: string; detail: string; created_at: string }>`
          select action, detail, created_at::text as created_at from audit_log order by id desc limit 12`;
    return { ranked, mine, history, log, me };
  });
