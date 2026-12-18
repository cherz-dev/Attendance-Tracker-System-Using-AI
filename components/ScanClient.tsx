"use client";
import {useCallback,useRef,useState} from "react";
import {Scanner} from "./Scanner";
import {cleanBarcodeDisplay} from "@/lib/barcode";
type Result={kind:"success"|"warning"|"error"|"pending";title:string;detail:string;roll:string};
function beep(ok:boolean){try{const ctx=new AudioContext(),o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=ok?880:220;g.gain.value=.08;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.2);o.onended=()=>{void ctx.close();};}catch{}}
function deviceId(){try{let id=localStorage.getItem("hallmark-device");if(!id){id=crypto.randomUUID();localStorage.setItem("hallmark-device",id);}return id;}catch{return "kiosk-storage-unavailable";}}
export function ScanClient(){
 const [roll,setRoll]=useState(""),[decoded,setDecoded]=useState(""),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[popup,setPopup]=useState(false);
 const busyRef=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const submit=useCallback(async(raw:string):Promise<boolean>=>{
 if(busyRef.current)return false;
 const value=cleanBarcodeDisplay(raw);
 const show=(kind:Result["kind"],title:string,detail:string)=>{if(timer.current)clearTimeout(timer.current);setResult({kind,title,detail,roll:value||raw});setPopup(true);if(kind!=="pending")timer.current=setTimeout(()=>setPopup(false),4500);};
 if(!value){show("error","Invalid roll number","Expected A24AID followed by two digits.");return false;}
 setDecoded(value);busyRef.current=true;setBusy(true);show("pending","Checking attendance","Waiting for database confirmation…");
 try{const res=await fetch("/api/scan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({raw:value,deviceId:deviceId()}),signal:AbortSignal.timeout(25000)});const data=await res.json();
 if(!res.ok||data.ok!==true){beep(false);show("error","Attendance not saved",String(data.error||"Server rejected the scan."));return false;}
 try{localStorage.setItem("hallmark-last-scan",String(Date.now()));}catch{}
 beep(true);const detail=[data.name,data.session==="after_break"?"After break":"Morning",data.time+" IST"].join(" · ");
 if(data.duplicate)show("warning","Already recorded",detail+" · No new attendance added.");
 else if(data.status==="late"||data.suspicious)show("warning",data.status==="late"?"Late attendance saved":"Attendance saved with warning",detail+(data.suspicious?" · Suspicious device flagged":""));
 else show("success","Attendance saved",detail);
 return true;
 }catch{beep(false);show("error","Confirmation unavailable","Check connection and retry. If already saved, the server will report a duplicate.");return false;}
 finally{busyRef.current=false;setBusy(false);setRoll("");}
 },[]);
 const colors={success:"var(--good)",warning:"var(--warn)",error:"var(--bad)",pending:"var(--primary)"};
 const symbols={success:"✓",warning:"!",error:"×",pending:"…"};
 const mark=result?.kind==="success"?<svg className="scan-check scan-symbol" viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>:<div className="scan-symbol" style={{fontSize:40,fontWeight:900,color:result?colors[result.kind]:undefined}}>{result?symbols[result.kind]:""}</div>;
 const panel=result&&<div key={result.kind+result.roll+result.title} className="scan-feedback" data-kind={result.kind} role={result.kind==="error"?"alert":"status"} style={{background:"var(--surface)",color:"var(--ink)",border:"2px solid "+colors[result.kind],borderRadius:16,padding:20,overflowWrap:"anywhere"}}>{mark}<h2 style={{margin:"4px 0",color:"var(--ink)"}}>{result.title}</h2><strong style={{fontSize:24}}>{result.roll}</strong><p style={{marginBottom:0}}>{result.detail}</p></div>;
 return <div className="grid2"><section><h1>Smart ID Scanner</h1><p className="muted">Hold your printed roll number steady until the server confirms attendance.</p><Scanner onCode={submit}/>{decoded&&<p className="muted">Last detected: <strong>{decoded}</strong></p>}</section><section className="card stack scan-entry"><h2>Attendance result</h2>{panel||<p className="muted">Waiting for student ID…</p>}<h3>Manual entry / retry</h3><form onSubmit={e=>{e.preventDefault();void submit(roll);}} style={{display:"flex",gap:8}}><input value={roll} onChange={e=>setRoll(e.target.value)} placeholder="A24AID14" style={{textTransform:"uppercase",minWidth:0}}/><button className="btn" disabled={busy}>{busy?"Checking…":"Mark"}</button></form>{result?.kind==="error"&&decoded&&<button className="btn secondary" disabled={busy} onClick={()=>void submit(decoded)}>Retry {decoded}</button>}<p className="muted">Green means saved. Amber means duplicate, late or suspicious. Red means not confirmed.</p></section>{popup&&result&&<div className="scan-toast" style={{position:"fixed",bottom:20,right:20,left:"auto",width:"min(420px, calc(100vw - 40px))",zIndex:1000,boxShadow:"0 12px 40px #0005",borderRadius:16}}>{panel}<button type="button" aria-label="Dismiss result" onClick={()=>setPopup(false)} style={{position:"absolute",top:10,right:10,background:"transparent",border:0,color:"white",fontSize:24,cursor:"pointer"}}>×</button></div>}</div>;
}
