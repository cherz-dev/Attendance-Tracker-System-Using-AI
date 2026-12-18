import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {claimClassroom,grantClassroom} from "@/lib/classroom-qr";
export async function POST(req:Request){const u=await getCurrentUser();if(!u||u.role!=="student"||!u.roll_no||req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({error:"Forbidden"},{status:403});const {code}=await req.json();if(typeof code!=="string"||!await claimClassroom(code,u.id))return NextResponse.json({error:"QR already used or expired. Wait for the next code."},{status:400});await grantClassroom(u.id);return NextResponse.json({ok:true});}
