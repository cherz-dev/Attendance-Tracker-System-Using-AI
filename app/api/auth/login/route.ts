import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email, password, gate } = await req.json();
    const rows = await query<{ id: number; password_hash: string; role: string }>(
      `select id, password_hash, role from users where email = $1`,
      [String(email).toLowerCase()],
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }
    if (gate === "admin" && user.role !== "admin") {
      return NextResponse.json({ error: "This desk is for admins only." }, { status: 403 });
    }
    if (gate === "class" && user.role === "admin") {
      return NextResponse.json(
        { error: "Admins sign in on the Admin desk." },
        { status: 403 },
      );
    }
    await createSession(user.id);
    return NextResponse.json({ ok: true, role: user.role });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Login failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
