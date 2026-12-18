"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
export function ClassroomEntry({code}:{code:string}){const router=useRouter();const [msg,setMsg]=useState("Checking classroom QR…");useEffect(()=>{fetch("/api/classroom-entry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code})}).then(async r=>{if(!r.ok)throw Error("QR expired or invalid. Scan again.");router.replace("/biometric");}).catch(e=>setMsg(e.message));},[code,router]);return <main className="shell"><p role="status">{msg}</p></main>;}
