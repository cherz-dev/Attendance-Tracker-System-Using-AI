"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
export function LiveDashboard({rows,day}:{rows:{overall:string;afterStatus:string}[];day:string}){
 const router=useRouter();const [session,setSession]=useState<"morning"|"break">("morning");
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible")router.refresh();};const timer=setInterval(refresh,5000);document.addEventListener("visibilitychange",refresh);return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};},[router]);
 const values=rows.map(r=>session==="morning"?r.overall:r.afterStatus);
 const present=values.filter(v=>v==="present").length,late=values.filter(v=>v==="late").length,absent=values.filter(v=>v.includes("absent")).length,pending=rows.length-present-late-absent;
 const pct=rows.length?Math.round((present+late)*100/rows.length):0;
 return <section className="stack"><div className="dashboard-hero"><div><span className="live-label">● AUTO REFRESH · 5s</span><h1>Attendance overview</h1><p>{day} · Class performance</p></div><div className="attendance-ring" style={{background:"conic-gradient(#34d399 "+pct+"%, #ffffff25 0)"}}><div><strong>{pct}%</strong><small>Attendance</small></div></div></div><div className="session-tabs"><button className={session==="morning"?"btn":"btn secondary"} onClick={()=>setSession("morning")}>Morning</button><button className={session==="break"?"btn":"btn secondary"} onClick={()=>setSession("break")}>After break</button></div><div className="metric-grid">{[["Total",rows.length,""],["Present",present,"good"],["Late",late,"warn"],["Absent",absent,"bad"],["Pending",pending,"muted"]].map(([label,value,cls])=><div className="card metric" key={label}><span>{label}</span><strong className={String(cls)}>{value}</strong></div>)}</div></section>;
}
