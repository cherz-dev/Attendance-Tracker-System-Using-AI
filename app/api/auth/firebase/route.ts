import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (!key) {
      return NextResponse.json({ error: "Firebase is not configured." }, { status: 500 });
    }
    const { idToken } = await req.json();
    const lookup = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      },
    );
    const data = await lookup.json();
    const phone = data?.users?.[0]?.phoneNumber as string | undefined;
    if (!lookup.ok || !phone) {
      return NextResponse.json({ error: "OTP was not verified." }, { status: 401 });
    }

    await query(`alter table users add column if not exists phone text`);

    const matched = await query<{ id: number }>(
      `select id from users where role = 'admin' and phone = $1`,
      [phone],
    );
    if (matched[0]) {
      await createSession(matched[0].id);
      return NextResponse.json({ ok: true });
    }

    const admins = await query<{ id: number; phone: string | null }>(
      `select id, phone from users where role = 'admin' order by id`,
    );
    const open = admins.find((a) => !a.phone);
    if (open && admins.filter((a) => !a.phone).length === 1 && admins.length === 1) {
      await query(`update users set phone = $1 where id = $2`, [phone, open.id]);
      await createSession(open.id);
      return NextResponse.json({ ok: true, linked: true });
    }

    return NextResponse.json(
      { error: `This number ${phone} is not linked to an admin.` },
      { status: 403 },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "OTP login failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
