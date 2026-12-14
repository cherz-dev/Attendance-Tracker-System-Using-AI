import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  try {
    await requireUser(["admin"]);
    const users = await query(
      `select id, email, name, role, roll_no, created_at::text as created_at from users order by id`,
    );
    const students = await query(
      `select id, roll_no, name, course, parent_phone, active from students order by roll_no`,
    );
    const scans = await query(
      `select id, roll_no, session, status, suspicious, day_key, scanned_at::text as scanned_at
       from scans order by id desc limit 40`,
    );
    const counts = await query<{ students: string; scans: string; users: string; messages: string }>(
      `select
         (select count(*)::text from students) as students,
         (select count(*)::text from scans) as scans,
         (select count(*)::text from users) as users,
         (select count(*)::text from outbox) as messages`,
    );
    return NextResponse.json({ users, students, scans, counts: counts[0] });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const me = await requireUser(["admin"]);
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "setRole") {
      const id = Number(body.id);
      const role = String(body.role);
      if (!["admin", "teacher", "rep", "student"].includes(role)) {
        return NextResponse.json({ error: "Bad role" }, { status: 400 });
      }
      if (id === me.id && role !== "admin") {
        const admins = await query<{ n: string }>(
          `select count(*)::text as n from users where role = 'admin'`,
        );
        if (Number(admins[0]?.n ?? 0) <= 1) {
          return NextResponse.json({ error: "Keep at least one admin" }, { status: 400 });
        }
      }
      await query(`update users set role = $1, roll_no = $2 where id = $3`, [
        role,
        body.rollNo ? String(body.rollNo).trim().toUpperCase() : null,
        id,
      ]);
      return NextResponse.json({ ok: true });
    }

    if (action === "deleteUser") {
      const id = Number(body.id);
      if (id === me.id) {
        return NextResponse.json({ error: "You cannot delete your own admin account" }, { status: 400 });
      }
      const target = await query<{ role: string }>(`select role from users where id = $1`, [id]);
      if (target[0]?.role === "admin") {
        const admins = await query<{ n: string }>(
          `select count(*)::text as n from users where role = 'admin'`,
        );
        if (Number(admins[0]?.n ?? 0) <= 1) {
          return NextResponse.json({ error: "Keep at least one admin" }, { status: 400 });
        }
      }
      await query(`delete from users where id = $1`, [id]);
      return NextResponse.json({ ok: true });
    }

    if (action === "deleteStudent") {
      await query(`delete from students where id = $1`, [Number(body.id)]);
      return NextResponse.json({ ok: true });
    }

    if (action === "wipe") {
      if (body.confirm !== "DELETE") {
        return NextResponse.json({ error: "Type DELETE to confirm" }, { status: 400 });
      }
      const scope = String(body.scope);
      if (scope === "scans") await query(`delete from scans`);
      else if (scope === "messages") await query(`delete from outbox`);
      else if (scope === "students") await query(`delete from students`);
      else if (scope === "members") await query(`delete from users where role <> 'admin'`);
      else if (scope === "all") {
        await query(`delete from scans`);
        await query(`delete from outbox`);
        await query(`delete from students`);
        await query(`delete from users where id <> $1`, [me.id]);
      } else {
        return NextResponse.json({ error: "Unknown wipe" }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
