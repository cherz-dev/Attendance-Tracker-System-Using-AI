import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
export const dynamic="force-dynamic";
async function proxy(path:string,body?:unknown){
 const url=process.env.WHATSAPP_SERVICE_URL, key=process.env.WHATSAPP_SERVICE_API_KEY;
 if(!url||!key)return NextResponse.json({error:"WhatsApp service not configured"},{status:503});
 try{
 const r=await fetch(url.replace(/\/$/,"")+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(25000)});
 return NextResponse.json(await r.json(),{status:r.status,headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"WhatsApp service unavailable"},{status:503});}
}
export async function GET(){try{await requireUser(["admin"]);}catch{return NextResponse.json({error:"Forbidden"},{status:403});}return proxy("/api/status");}
export async function POST(req:Request){try{await requireUser(["admin"]);}catch{return NextResponse.json({error:"Forbidden"},{status:403});}if(req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({error:"Invalid origin"},{status:403});const {phone,message,action}=await req.json();if(action==="restart")return proxy("/api/restart",{});return proxy("/api/send",{phone,message});}
