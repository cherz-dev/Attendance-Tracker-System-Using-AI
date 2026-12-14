import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    const clean = String(email || "").trim().toLowerCase();
    const admins = await query<{ id: number }>(
      `select id from users where email = $1 and role = 'admin'`,
      [clean],
    );
    if (!admins[0]) {
      return NextResponse.json({ error: "No admin account with that email." }, { status: 404 });
    }

    await query(`
      create table if not exists password_resets (
        id serial primary key,
        email text not null,
        code_hash text not null,
        expires_at timestamptz not null
      )
    `);

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const hash = await bcrypt.hash(code, 8);
    await query(`delete from password_resets where email = $1`, [clean]);
    await query(
      `insert into password_resets (email, code_hash, expires_at)
       values ($1, $2, now() + interval '10 minutes')`,
      [clean, hash],
    );

    return NextResponse.json({
      ok: true,
      otp: code,
      note: "No email server is connected, so the OTP is shown here. It expires in 10 minutes.",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not create OTP";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
