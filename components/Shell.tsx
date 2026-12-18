"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {

  const [dark,setDark]=useState(false);
  const [palette,setPalette]=useState("sand");
  useEffect(()=>{const saved=localStorage.getItem("hallmark-palette");if(saved&&["sand","signature","cream","red","blue","soil","java","midnight"].includes(saved))setPalette(saved);},[]);
  useEffect(()=>{document.documentElement.dataset.palette=palette;},[palette]);
  useEffect(()=>{const saved=localStorage.getItem("hallmark-theme");setDark(saved?saved==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches);},[]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";},[dark]);
  const path = usePathname();
  useEffect(()=>{
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||["/scan","/biometric","/classroom-qr"].includes(path))return;
    const root=document.querySelector("main.shell");if(!root)return;
    const seen=new WeakSet<Element>();
    const observer=new IntersectionObserver(entries=>{let i=0;for(const e of entries){if(e.isIntersecting){(e.target as HTMLElement).style.setProperty("--motion-index",String(Math.min(i++,7)));e.target.classList.add("motion-visible");observer.unobserve(e.target);}}},{threshold:0.08});
    function attach(){root!.querySelectorAll(".card,.dashboard-hero,.dashboard-details,.activity-row,tbody tr").forEach(el=>{if(seen.has(el))return;seen.add(el);if(el.getBoundingClientRect().top>window.innerHeight){el.classList.add("motion-reveal");observer.observe(el);}});}
    attach();const mutations=new MutationObserver(attach);mutations.observe(root,{childList:true,subtree:true});
    return()=>{observer.disconnect();mutations.disconnect();root.querySelectorAll(".motion-reveal,.motion-visible").forEach(el=>el.classList.remove("motion-reveal","motion-visible"));};
  },[path]);
  const router = useRouter();
  const links = [
    { href: "/", label: "Board" },
    { href: "/scan", label: "Scan" },
    { href: "/people", label: "People" },
    { href: "/ranking", label: "Ranking" },
    { href: "/reports", label: "Reports" },
  ];
  links.push({href:"/history",label:"History"});
  if(role==="student"){ links.splice(2,3); links.push({href:"/biometric",label:"Biometric"},{href:"/profile",label:"My Profile"}); }
  if (["admin","teacher","rep"].includes(role)) links.push({href:"/classroom-qr",label:"Classroom QR"});
  if (role === "admin") links.push({ href: "/admin", label: "Admin" });

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(role === "admin" ? "/admin/login" : "/login");
    router.refresh();
  }

  return (
    <div>
      <header className="app">
        <div className="brand-mark" style={{ marginRight: "auto" }}><span className="brand-symbol" aria-hidden="true">H</span><div className="brand-copy"><strong>HALLMARK AI</strong><div className="muted">Attendance workspace · {role}</div></div></div>
        <nav>
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={path===l.href?"page":undefined} className={path === l.href ? "active" : ""}>{l.label}</Link>
          ))}
        </nav>
        <LiveClock />
        <select aria-label="Colour theme" value={palette} style={{width:"auto",maxWidth:"100%"}} onChange={e=>{setPalette(e.target.value);localStorage.setItem("hallmark-palette",e.target.value);}}>{[["sand","Sand & Chocolate"],["signature","Signature palette"],["cream","Transparent Yellow"],["red","Sceptre Red"],["blue","Cerulean Blue"],["soil","Potting Soil"],["java","Java Brown"],["midnight","Midnight Indigo"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
        <button className="btn secondary" type="button" aria-label="Toggle dark mode" onClick={()=>{localStorage.setItem("hallmark-theme",dark?"light":"dark");setDark(!dark);}}>{dark?"☀ Light":"☾ Dark"}</button>
        <span className="muted">{name}</span>
        <button className="btn secondary" type="button" onClick={() => void logout()}>Logout</button>
      </header>
      <main className={"shell"+(["/scan","/biometric","/classroom-qr"].includes(path)?"":" motion-page")} key={path}>{children}</main>
    </div>
  );
}

function LiveClock(){
 const [now,setNow]=useState<Date|null>(null);
 useEffect(()=>{const tick=()=>setNow(new Date());tick();const id=setInterval(tick,1000);return()=>clearInterval(id);},[]);
 const parts=now?new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true}).formatToParts(now):[];
 const time=parts.filter(p=>p.type!=="dayPeriod").map(p=>p.value).join("").trim()||"--:--:--";
 const period=parts.find(p=>p.type==="dayPeriod")?.value.toUpperCase()||"";
 const date=now?now.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata",weekday:"short",day:"numeric",month:"short",year:"numeric"}):"India Standard Time";
 return <div className="site-clock"><span className="clock-dot" aria-hidden="true"/><div><div className="clock-time">{time}<small>{period} · IST</small></div><span className="clock-date">{date}</span></div></div>;
}
