import {getTelegramConfig} from "@/lib/telegram-config";
import {NextResponse} from "next/server";
import {timingSafeEqual} from "node:crypto";
import {query} from "@/lib/db";
import {todayBoard,ranking,istParts} from "@/lib/attendance";
import {commands,telegramCall} from "@/lib/telegram-control";
export const runtime="nodejs";
export const maxDuration=30;
export async function POST(req:Request){
 const config=await getTelegramConfig();const secret=config.secret,provided=req.headers.get("x-telegram-bot-api-secret-token")||"";
 if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(provided)||!timingSafeEqual(Buffer.from(secret),Buffer.from(provided)))return new NextResponse(null,{status:403});
 const u=await req.json(),m=u.message,chat=config.admin;
 if(!chat||!m||m.chat?.type!=="private"||String(m.chat.id)!==chat||String(m.from?.id)!==chat||typeof m.text!=="string")return NextResponse.json({ok:true});
 const [raw,...args]=m.text.trim().split(/\s+/),cmd=raw.split("@")[0].toLowerCase();
 if(!cmd.startsWith("/"))return NextResponse.json({ok:true});
 let out="";
 try{
 if(cmd==="/start"||cmd==="/help")out="HALLMARK AI · ADMIN\n\n"+commands.map(([c,d])=>"/"+c+" — "+d).join("\n");
 else if(cmd==="/website")out="https://attendance-tracker-system-using-ai.vercel.app/admin";
 else if(cmd==="/status"){await query("select 1");out="Database: online\nTelegram webhook: online\nWebsite: https://attendance-tracker-system-using-ai.vercel.app";}
 else if(cmd==="/pending"){const rows=await query<{kind:string;roll_no:string}>("select kind,roll_no from student_account_requests order by id desc limit 100");out="Pending requests: "+rows.length+" (up to 100)\n"+rows.map(r=>r.roll_no+" · "+r.kind).join("\n");}
 else if(cmd==="/students"){const rows=await query<{roll_no:string;name:string}>("select roll_no,name from students where active=true order by roll_no");out="Active students: "+rows.length+"\n"+rows.map(r=>r.roll_no+" · "+r.name).join("\n");}
 else if(cmd==="/student"){const roll=(args[0]||"").toUpperCase();if(!/^[A-Z0-9]{3,32}$/.test(roll))out="Usage: /student ROLLNUMBER";else{const [s]=await query<{name:string}>("select name from students where roll_no=$1",[roll]);const rows=await query<{day_key:string;session:string;status:string}>("select day_key,session,status from scans where roll_no=$1 order by scanned_at desc limit 20",[roll]);out=s?roll+" · "+s.name+"\nRecent attendance:\n"+rows.map(r=>r.day_key+" · "+r.session+" · "+r.status).join("\n"):"Student not found";}}
 else if(cmd==="/ranking"||cmd==="/shortage"){const rows=(await ranking()).filter(r=>cmd==="/ranking"||r.pct<75);out="Recorded morning attendance (scan days only)\n"+(rows.map(r=>r.rollNo+" · "+r.pct+"%").join("\n")||"None");}
 else if(["/today","/report","/present","/absent","/late","/afterbreak","/activity","/suspicious"].includes(cmd)){const b=await todayBoard();const count=(s:string)=>b.rows.filter(r=>r.overall===s).length;out=b.dayKey+" · "+b.label+" IST\n";if(cmd==="/today"||cmd==="/report")out+="Total: "+b.rows.length+"\nPresent: "+count("present")+"\nLate: "+count("late")+"\nAbsent: "+count("absent")+"\nNot yet: "+count("not_yet")+"\nAfter break present: "+b.rows.filter(r=>r.afterStatus==="present").length+"\nAfter break late: "+b.rows.filter(r=>r.afterStatus==="late").length+"\nAfter break absent: "+b.rows.filter(r=>r.afterStatus==="after_break_absent").length;
 else if(cmd==="/activity")out+=b.activity.map(r=>r.roll_no+" · "+r.session+" · "+r.status).join("\n")||"No activity";
 else {const rows=b.rows.filter(r=>cmd==="/afterbreak"|| (cmd==="/suspicious"?r.suspicious:r.overall===cmd.slice(1)));out+=rows.map(r=>r.rollNo+" · "+r.name+" · "+(cmd==="/afterbreak"?r.afterStatus:r.overall)).join("\n")||"None";}}
 else out="Unknown command. Use /help.";
 }catch{out="Unable to retrieve report. Check website database.";}
 try{for(let i=0;i<Math.min(out.length,16000);i+=3900)await telegramCall("sendMessage",{chat_id:chat,text:out.slice(i,i+3900),protect_content:true});}catch{return NextResponse.json({ok:false},{status:502});}
 return NextResponse.json({ok:true});
}
