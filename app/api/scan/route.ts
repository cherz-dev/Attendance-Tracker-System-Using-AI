import { NextResponse } from "next/server";
import { getCurrentUser, type User } from "@/lib/auth";
import { cleanBarcodeDisplay } from "@/lib/barcode";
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
    const roll = cleanBarcodeDisplay(String(raw ?? ""));
    if (!roll) return NextResponse.json({ error: "Invalid class roll number" }, { status: 400 });
    const result = await recordScan(roll, String(deviceId ?? "unknown-device"), user);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Scan failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
