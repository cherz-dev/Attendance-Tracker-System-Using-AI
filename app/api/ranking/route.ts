import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { ranking } from "@/lib/attendance";

export async function GET() {
  try {
    await requireUser();
    const ranked = await ranking();
    return NextResponse.json({ ranked });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
