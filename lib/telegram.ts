import {notifyWhatsApp} from "./green-api";
import {getTelegramConfig} from "./telegram-config";
async function sendTelegram(event:string,detail:string){const {token,chat}=await getTelegramConfig();if(!token||!chat)return false;try{const r=await fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chat,text:("HALLMARK ATTENDANCE\n"+event+"\n"+detail+"\n"+new Date().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST").slice(0,4000),protect_content:true}),signal:AbortSignal.timeout(3500)});const d=await r.json();return r.ok&&d.ok===true;}catch{return false;}}

export async function notifyTelegram(event:string,detail:string){const [telegram]=await Promise.allSettled([sendTelegram(event,detail),notifyWhatsApp(event,detail)]);return telegram.status==="fulfilled"&&telegram.value;}
