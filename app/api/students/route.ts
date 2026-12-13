import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listStudents, saveStudent } from "@/lib/attendance";

export async function GET() {
  try {
    await requireUser();
    const students = await listStudents();
    return NextResponse.json({ students });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    await requireUser(["admin"]);
    const body = await req.json();
    const result = await saveStudent(body);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
