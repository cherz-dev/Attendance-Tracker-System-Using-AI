import { NextResponse } from "next/server";
import { getCurrentUser, type User } from "@/lib/auth";
import { recordScan } from "@/lib/attendance";

const kiosk: User = {
  id: 0,
  email: "kiosk@hallmark",
  name: "Kiosk",
  role: "student",
  roll_no: null,
};

export async function POST(req: Request) {
  try {
    const user = (await getCurrentUser()) ?? kiosk;
    const { raw, deviceId } = await req.json();
    const result = await recordScan(String(raw ?? ""), String(deviceId ?? "unknown-device"), user);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Scan failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
