import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { todayBoard } from "@/lib/attendance";

export async function GET() {
  try {
    await requireUser();
    const data = await todayBoard();
    return NextResponse.json(data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
