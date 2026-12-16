"use client";
import {useEffect,useState} from "react";
import {startRegistration,startAuthentication} from "@simplewebauthn/browser";
import {useRouter} from "next/navigation";
export function BiometricAttendance(){
 const [registered,setRegistered]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const router=useRouter();
 async function api(action:string,response?:unknown){const r=await fetch("/api/biometric",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,response})});const data=await r.json();if(!r.ok||data.error)throw new Error(data.error||"Request failed");return data;}
 useEffect(()=>{api("status").then(d=>setRegistered(d.registered)).catch(e=>setMessage(e.message));},[]);
 async function run(){setBusy(true);setMessage("");try{
 if(!window.PublicKeyCredential)throw new Error("This browser does not support passkeys");
 if(!registered){const optionsJSON=await api("register-options");const response=await startRegistration({optionsJSON});await api("register-verify",response);setRegistered(true);setMessage("Passkey registered. You can now mark attendance.");}
 else{const optionsJSON=await api("authenticate-options");const response=await startAuthentication({optionsJSON});const result=await api("authenticate-verify",response);setMessage(result.duplicate?"Attendance already marked for this session.":result.name+" · "+result.status+" · "+result.time+" IST");router.refresh();}
 }catch(e){setMessage(e instanceof Error?e.message:"Verification failed");}finally{setBusy(false);}}
 return <section className="card"><h2>Mobile Biometric Attendance</h2><p>Use your device fingerprint, face unlock or PIN. No fingerprint data is stored by Hallmark.</p><button className="btn" disabled={busy||registered===null} onClick={()=>void run()}>{busy?"Verifying…":registered?"Verify and mark attendance":"Register passkey"}</button><p role="status">{message}</p><p className="muted">Use only your own student account and device. Registration does not mark attendance.</p></section>;
}