"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  const [clock,setClock]=useState("");
  const [dark,setDark]=useState(false);
  useEffect(()=>{const saved=localStorage.getItem("hallmark-theme");setDark(saved?saved==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches);const tick=()=>setClock(new Date().toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true}));tick();const id=setInterval(tick,1000);return()=>clearInterval(id);},[]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";},[dark]);
  const path = usePathname();
  const router = useRouter();
  const links = [
    { href: "/", label: "Board" },
    { href: "/scan", label: "Scan" },
    { href: "/people", label: "People" },
    { href: "/ranking", label: "Ranking" },
    { href: "/reports", label: "Reports" },
  ];
  links.push({href:"/history",label:"History"});
  if(role==="student"){ links.splice(2,3); links.push({href:"/biometric",label:"Biometric"}); }
  if (role === "admin") links.push({ href: "/admin", label: "Admin" });

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(role === "admin" ? "/admin/login" : "/login");
    router.refresh();
  }

  return (
    <div>
      <header className="app">
        <div style={{ marginRight: "auto" }}>
          <strong>Hallmark</strong>
          <div className="muted">Class attendance · {role}</div>
        </div>
        <nav>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>{l.label}</Link>
          ))}
        </nav>
        <span className="site-clock">{clock || "Loading clock"} <small>IST</small></span>
        <button className="btn secondary" type="button" aria-label="Toggle dark mode" onClick={()=>{localStorage.setItem("hallmark-theme",dark?"light":"dark");setDark(!dark);}}>{dark?"☀ Light":"☾ Dark"}</button>
        <span className="muted">{name}</span>
        <button className="btn secondary" type="button" onClick={() => void logout()}>Logout</button>
      </header>
      <main className="shell">{children}</main>
    </div>
  );
}
