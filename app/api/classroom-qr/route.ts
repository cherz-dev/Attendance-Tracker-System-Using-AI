import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {classroomCode} from "@/lib/classroom-qr";
export const dynamic="force-dynamic";
export async function GET(){const u=await getCurrentUser();if(!u||!["admin","teacher","rep"].includes(u.role))return NextResponse.json({error:"Staff only"},{status:403});return NextResponse.json({code:classroomCode()},{headers:{"Cache-Control":"no-store"}});}
