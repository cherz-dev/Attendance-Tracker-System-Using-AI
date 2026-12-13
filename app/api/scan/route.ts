import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { recordScan } from "@/lib/attendance";

export async function POST(req: Request) {
  try {
    const user = await requireUser(["admin", "teacher", "rep"]);
    const { raw, deviceId } = await req.json();
    const result = await recordScan(String(raw ?? ""), String(deviceId ?? "unknown-device"), user);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Scan failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
