import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {validCode,grantClassroom} from "@/lib/classroom-qr";
export async function POST(req:Request){const u=await getCurrentUser();if(!u||u.role!=="student"||!u.roll_no||req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({error:"Forbidden"},{status:403});const {code}=await req.json();if(typeof code!=="string"||!validCode(code))return NextResponse.json({error:"Invalid or expired QR"},{status:400});await grantClassroom(u.id);return NextResponse.json({ok:true});}
