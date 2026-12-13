import { NextResponse } from "next/server";
import { createSession, hashPassword } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email, password, name } = await req.json();
    if (!email || !password || !name || password.length < 8) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const existing = await query(`select id from users where email = $1`, [
      String(email).toLowerCase(),
    ]);
    if (existing[0]) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 });
    }
    const count = await query<{ n: string }>(`select count(*)::text as n from users`);
    const role = Number(count[0]?.n ?? 0) === 0 ? "admin" : "student";
    const password_hash = await hashPassword(password);
    const rows = await query<{ id: number }>(
      `insert into users (email, name, password_hash, role)
       values ($1, $2, $3, $4) returning id`,
      [String(email).toLowerCase(), name, password_hash, role],
    );
    await createSession(rows[0].id);
    return NextResponse.json({ ok: true, role });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Signup failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
