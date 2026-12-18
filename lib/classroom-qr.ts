import {createHmac,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {istParts,classify} from "./attendance";
import {query} from "./db";
function sign(s:string){const key=process.env.SESSION_SECRET||process.env.DATABASE_URL;if(!key)throw Error("Missing secret");return createHmac("sha256",key).update("classroom-qr:"+s).digest("hex");}
function seal(s:string){return s+"."+sign(s);}
function open(s:string){const i=s.lastIndexOf(".");if(i<0)return null;const p=s.slice(0,i),sig=s.slice(i+1);return /^[a-f0-9]{64}$/.test(sig)&&timingSafeEqual(Buffer.from(sig),Buffer.from(sign(p)))?p.split("."):null;}
function session(){const c=istParts();return c.dayKey+"_"+classify(c.minutes).session;}
export function classroomCode(){return seal("qr."+session()+"."+(Math.floor(Date.now()/10000)+1)*10000);}
export function validCode(code:string){const p=open(code);return !!p&&p.length===3&&p[0]==="qr"&&p[1]===session()&&Number(p[2])>Date.now()&&Number(p[2])<=Date.now()+10000;}
export async function grantClassroom(uid:number){const jar=await cookies();jar.set("hallmark_classroom",seal("grant."+uid+"."+session()+"."+(Date.now()+120000)),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:120});}
export async function hasClassroom(uid:number){const jar=await cookies();const p=open(jar.get("hallmark_classroom")?.value||"");return !!p&&p.length===4&&p[0]==="grant"&&p[1]===String(uid)&&p[2]===session()&&Number(p[3])>Date.now();}
export async function consumeClassroom(uid:number){if(!await hasClassroom(uid))return false;const jar=await cookies();const token=jar.get("hallmark_classroom")!.value;await query("create table if not exists classroom_qr_used(token_hash text primary key,expires_at timestamptz not null)");const rows=await query("insert into classroom_qr_used(token_hash,expires_at) values($1,now()+interval '3 minutes') on conflict do nothing returning token_hash",[sign(token)]);jar.delete("hallmark_classroom");return rows.length===1;}
