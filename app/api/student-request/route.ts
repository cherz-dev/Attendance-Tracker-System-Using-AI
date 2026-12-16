import {notifyTelegram} from "@/lib/telegram";
import {NextResponse} from "next/server";
import {hashPassword,getCurrentUser} from "@/lib/auth";
import {query,getPool} from "@/lib/db";
export async function GET(){if((await getCurrentUser())?.role!=="admin")return NextResponse.json({error:"Forbidden"},{status:403});return NextResponse.json({requests:await query("select id,kind,roll_no,email,student_name,created_at from student_account_requests order by id desc")});}
export async function POST(req:Request){
 try{
 const b=await req.json();
 if(b.action==="approve"||b.action==="reject"){
 if((await getCurrentUser())?.role!=="admin")return NextResponse.json({error:"Forbidden"},{status:403});
 const c=await getPool().connect();try{await c.query("BEGIN");
 const {rows:[r]}=await c.query("select * from student_account_requests where id=$1 for update",[b.id]);
 if(!r)throw new Error("Request no longer exists");
 if(b.action==="approve"){
 if(r.kind==="register"){await c.query("select pg_advisory_xact_lock(hashtext($1))",[r.roll_no]);if(!r.student_name)throw new Error("Missing applicant name. Reject and ask student to register again.");await c.query("insert into students(roll_no,name,active) values($1,$2,true) on conflict(roll_no) do nothing",[r.roll_no,r.student_name]);const x=await c.query("insert into users(email,name,password_hash,role,roll_no) select $1,s.name,$2,'student',s.roll_no from students s where s.roll_no=$3 and s.active=true and not exists(select 1 from users where role='student' and roll_no=$3) on conflict(email) do nothing",[r.email,r.password_hash,r.roll_no]);if(!x.rowCount)throw new Error("Account exists or student inactive");}
 else{const x=await c.query("update users set password_hash=$1 where role='student' and email=$2 and roll_no=$3 returning id",[r.password_hash,r.email,r.roll_no]);if(!x.rowCount)throw new Error("Account not found");await c.query("delete from attendance_passkeys where user_id=$1",[x.rows[0].id]);await c.query("delete from attendance_passkey_challenges where user_id=$1",[x.rows[0].id]);}
 }
 await c.query("delete from student_account_requests where id=$1",[r.id]);await c.query("COMMIT");await notifyTelegram("Account request "+b.action,r.kind+" · "+r.roll_no);return NextResponse.json({ok:true});
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 }
 const kind=b.kind,roll=String(b.rollNo||"").trim().toUpperCase(),email=String(b.email||"").trim().toLowerCase(),password=String(b.password||"");
 if(!["register","reset"].includes(kind)||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10||Buffer.byteLength(password)>72)return NextResponse.json({error:"Enter valid details and a password of at least 10 characters."},{status:400});
 const name=String(b.name||"").trim();
 if(!/^[A-Z0-9]{3,32}$/.test(roll)|| (kind==="register"&&(name.length<2||name.length>120)))return NextResponse.json({error:"Enter a valid roll number and full name."},{status:400});
 const hash=await hashPassword(password);
 const inserted=await query("insert into student_account_requests(kind,roll_no,email,password_hash,student_name) select $1,$2,$3,$4,$5 where (($1='register' and not exists(select 1 from users where email=$3 or (role='student' and roll_no=$2))) or ($1='reset' and exists(select 1 from users where role='student' and roll_no=$2 and email=$3))) on conflict(kind,roll_no) do nothing returning id",[kind,roll,email,hash,kind==="register"?name:null]);
 if(inserted.length)await notifyTelegram("New "+kind+" request",roll);
 if(kind==="register"&&!inserted.length){const pending=await query("select id from student_account_requests where kind=$1 and roll_no=$2 and email=$3",[kind,roll,email]);if(pending.length)return NextResponse.json({ok:true,pending:true});return NextResponse.json({error:"Registration could not be submitted. Ask admin to check your existing account or pending request."},{status:409});}
 return NextResponse.json({ok:true});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Request failed"},{status:400});}
}