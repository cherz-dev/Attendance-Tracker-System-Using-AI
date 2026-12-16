import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {getPool} from "@/lib/db";
import {istParts} from "@/lib/attendance";
export async function POST(req:Request){
 const user=await getCurrentUser();if(!user||!["admin","teacher","rep"].includes(user.role))return NextResponse.json({error:"Forbidden"},{status:403});
 const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return NextResponse.json({error:"Invalid origin"},{status:403});
 const {roll,day,session,status,reason}=await req.json();
 if(typeof roll!=="string"||typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day>istParts().dayKey||!["morning","after_break"].includes(session)||!["present","late","absent"].includes(status)||typeof reason!=="string"||reason.trim().length<3||reason.length>500)return NextResponse.json({error:"Invalid correction"}, {status:400});
 const db=await getPool().connect();
 try{await db.query("begin");const student=await db.query("select roll_no from students where roll_no=$1 and active=true for update",[roll]);if(!student.rowCount)throw new Error("Student not found");
 const previous=await db.query("select status from scans where roll_no=$1 and day_key=$2 and session=$3 order by scanned_at desc,id desc limit 1",[roll,day,session]);
 await db.query("insert into scans(roll_no,day_key,session,status,edited_by,edit_reason,note) values($1,$2,$3,$4,$5,$6,$7)",[roll,day,session,status,user.email,reason.trim(),"Previous: "+(previous.rows[0]?.status||"not recorded")]);
 await db.query("commit");return NextResponse.json({ok:true});
 }catch{await db.query("rollback");return NextResponse.json({error:"Correction failed"},{status:400});}finally{db.release();}
}
