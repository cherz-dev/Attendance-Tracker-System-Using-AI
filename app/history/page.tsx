import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {query} from "@/lib/db";
import {istParts} from "@/lib/attendance";
import {Shell} from "@/components/Shell";
import {CorrectionForm} from "@/components/CorrectionForm";
export const dynamic="force-dynamic";
export default async function History({searchParams}:{searchParams:Promise<{roll?:string}>}){
 const user=await getCurrentUser();if(!user)redirect("/login");
 const staff=["admin","teacher","rep"].includes(user.role);
 const students=await query<{roll_no:string;name:string}>("select roll_no,name from students where active=true and ($1::boolean or roll_no=$2) order by roll_no",[staff,user.roll_no]);
 const params=await searchParams;const roll=students.find(s=>s.roll_no===params.roll)?.roll_no||students[0]?.roll_no||"";
 const rows=await query<{day_key:string;session:string;status:string}>("select distinct on(day_key,session) day_key,session,status from scans where roll_no=$1 order by day_key desc,session,scanned_at desc,id desc",[roll]);
 const days=await query<{day_key:string}>("select distinct day_key from scans where day_key<$1 order by day_key",[istParts().dayKey]);
 const morning=new Map(rows.filter(r=>r.session==="morning").map(r=>[r.day_key,r.status]));
 let attended=0;const risk=days.map((d,i)=>{const status=morning.get(d.day_key);if(status==="present"||status==="late")attended++;const pct=Math.round(attended*100/(i+1));return {day:d.day_key,pct,label:i<3?"Insufficient data":pct<75?"High risk":pct<85?"Watch":"Low risk"};});
 const audit=staff?await query<{roll_no:string;day_key:string;session:string;status:string;edited_by:string;edit_reason:string;note:string;scanned_at:Date}>("select roll_no,day_key,session,status,edited_by,edit_reason,note,scanned_at from scans where edited_by is not null order by scanned_at desc,id desc limit 100"):[];
 return <Shell name={user.name} role={user.role}><div className="stack"><h1>Attendance history & risk</h1><form className="card"><select name="roll" defaultValue={roll}>{students.map(s=><option key={s.roll_no} value={s.roll_no}>{s.name} · {s.roll_no}</option>)}</select><button className="btn">View history</button></form><div className="card"><h2>Daily attendance</h2><div style={{overflowX:"auto"}}><table><thead><tr><th>Date</th><th>Morning</th><th>After break</th></tr></thead><tbody>{[...new Set([...days.map(d=>d.day_key),...rows.map(r=>r.day_key)])].sort().reverse().map(d=><tr key={d}><td>{d}</td><td>{morning.get(d)||"Not recorded"}</td><td>{rows.find(r=>r.day_key===d&&r.session==="after_break")?.status||"Not recorded"}</td></tr>)}</tbody></table></div></div><div className="card"><h2>Attendance risk history</h2><p className="muted">Rule-based cumulative morning attendance on recorded class days, excluding today. Not a trained AI model.</p><table><thead><tr><th>Date</th><th>Attendance</th><th>Risk</th></tr></thead><tbody>{risk.reverse().map(r=><tr key={r.day}><td>{r.day}</td><td>{r.pct}%</td><td>{r.label}</td></tr>)}</tbody></table></div>{staff&&<><CorrectionForm students={students} day={istParts().dayKey}/><div className="card" style={{overflowX:"auto"}}><h2>Audit logs · latest 100</h2><table><thead><tr><th>Student / date</th><th>Change</th><th>Editor</th><th>Reason</th><th>Edited at IST</th></tr></thead><tbody>{audit.map((a,i)=><tr key={i}><td>{a.roll_no} · {a.day_key} · {a.session}</td><td>{a.note} → {a.status}</td><td>{a.edited_by}</td><td>{a.edit_reason}</td><td>{new Date(a.scanned_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td></tr>)}</tbody></table></div></>}</div></Shell>;
}
