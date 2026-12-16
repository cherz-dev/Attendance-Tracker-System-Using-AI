import {NextResponse} from "next/server";
import {getCurrentUser,hashPassword} from "@/lib/auth";
import {query} from "@/lib/db";
export async function POST(req:Request){
 const admin=await getCurrentUser();
 if(admin?.role!=="admin")return NextResponse.json({error:"Forbidden"},{status:403});
 try{
 const body=await req.json();
 const roll=String(body.rollNo||"").trim().toUpperCase(),email=String(body.email||"").trim().toLowerCase(),password=String(body.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10||password.length>72)return NextResponse.json({error:"Valid email and password of 10–72 characters required"},{status:400});
 const hash=await hashPassword(password);
 const rows=await query("insert into users(email,name,password_hash,role,roll_no) select $1,s.name,$2,'student',s.roll_no from students s where s.roll_no=$3 and s.active=true and not exists(select 1 from users u where u.role='student' and u.roll_no=s.roll_no) on conflict(email) do nothing returning id",[email,hash,roll]);
 if(!rows.length)return NextResponse.json({error:"Student not found or account already exists"},{status:409});
 return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:"Account creation failed"},{status:500});}
}