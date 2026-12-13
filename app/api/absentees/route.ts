import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { publishAbsentees } from "@/lib/attendance";

export async function POST(req: Request) {
  try {
    const user = await requireUser(["admin", "teacher", "rep"]);
    const { kind } = await req.json();
    if (kind !== "morning" && kind !== "after_break") {
      return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
    }
    const result = await publishAbsentees(kind, user);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
