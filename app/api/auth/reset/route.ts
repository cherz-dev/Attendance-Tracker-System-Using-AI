import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { hashPassword } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email, otp, password } = await req.json();
    const clean = String(email || "").trim().toLowerCase();
    const code = String(otp || "").trim();
    const next = String(password || "");
    if (next.length < 8) {
      return NextResponse.json({ error: "Password must be 8+ characters" }, { status: 400 });
    }

    const rows = await query<{ id: number; code_hash: string }>(
      `select id, code_hash from password_resets
       where email = $1 and expires_at > now()
       order by id desc limit 1`,
      [clean],
    );
    const row = rows[0];
    if (!row || !(await bcrypt.compare(code, row.code_hash))) {
      return NextResponse.json({ error: "OTP is wrong or expired." }, { status: 400 });
    }

    const hash = await hashPassword(next);
    await query(`update users set password_hash = $1 where email = $2 and role = 'admin'`, [
      hash,
      clean,
    ]);
    await query(`delete from password_resets where email = $1`, [clean]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Reset failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
