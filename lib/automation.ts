import {query} from "./db";
import {istParts,todayBoard,ranking} from "./attendance";
import {notifyTelegram} from "./telegram";
export async function automationTick(){
 const c=istParts(), day=c.dayKey;
 const holidays=await query("select day_key from college_holidays where day_key=$1",[day]);
 if(holidays.length)return {holiday:true};
 const settings=(await query<{config:Record<string,boolean>}>("select config from automation_settings where id=1"))[0]?.config||{};
 const b=await todayBoard();
 async function event(key:string,body:string){await query("insert into automation_events(event_key,body) values($1,$2) on conflict do nothing",[day+":"+key,body]);}
 if(c.minutes>=570&&settings.morning!==false)await event("morning","Morning absentees: "+(b.rows.filter(r=>r.overall==="absent").map(r=>r.rollNo).join(", ")||"None"));
 if(c.minutes>=700&&settings.afterbreak!==false)await event("afterbreak","After-break absentees: "+(b.rows.filter(r=>r.afterStatus==="after_break_absent").map(r=>r.rollNo).join(", ")||"None"));
 if(c.minutes>=700&&settings.shortage!==false){const r=await ranking();await event("shortage","Attendance shortage (recorded scan days): "+(r.filter(x=>x.risk).map(x=>x.rollNo+" "+x.pct+"%").join(", ")||"None"));}
 if(c.minutes>=700&&settings.frequentLate!==false){const late=await query<{roll_no:string;n:string}>("select roll_no,count(distinct day_key)::text n from scans where session=\'morning\' and status=\'late\' and day_key >= $1 and day_key <= $2 group by roll_no having count(distinct day_key)>=3",[new Date(Date.now()-7*86400000).toISOString().slice(0,10),day]);if(late.length)await event("frequent-late","Three or more late days in the past week: "+late.map(x=>x.roll_no+" ("+x.n+")").join(", "));}
 if(c.minutes>=700&&settings.repeatedAbsence!==false){const absent=await query<{roll_no:string}>(`with days as (select distinct day_key from scans where day_key <= $1 and not exists(select 1 from college_holidays h where h.day_key=scans.day_key) order by day_key desc limit 3) select st.roll_no from students st where st.active and (select count(*) from days)=3 and not exists(select 1 from scans s join days d on d.day_key=s.day_key where s.roll_no=st.roll_no and s.session=\'morning\' and s.status in (\'present\',\'late\'))`,[day]);if(absent.length)await event("repeated-absence","Missing morning attendance on last three recorded days: "+absent.map(x=>x.roll_no).join(", "));}
 const pending=await query<{event_key:string;body:string}>("select event_key,body from automation_events where delivered_at is null order by created_at limit 5");
 for(const p of pending){if(await notifyTelegram("Automatic report",p.body))await query("update automation_events set delivered_at=now() where event_key=$1",[p.event_key]);}
 return {day,pending:pending.length};
}
