export async function notifyWhatsApp(event:string,detail:string):Promise<boolean>{
 const {GREEN_API_URL:url,GREEN_API_INSTANCE:id,GREEN_API_TOKEN:token,GREEN_API_CHAT_ID:chat}=process.env;
 if(!url||!id||!token||!chat)return false;
 try{
 const base=new URL(url);
 if(base.protocol!=="https:"||!/(^|\.)(green-api\.com|greenapi\.com)$/.test(base.hostname)||base.username||base.password||!/^\d+$/.test(id)||!/^\d+(?:-\d+)?@g\.us$/.test(chat))return false;
 const response=await fetch(base.origin+"/waInstance"+id+"/sendMessage/"+encodeURIComponent(token),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chatId:chat,message:("*HALLMARK AI*\n"+event+"\n"+detail+"\n"+new Date().toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST").slice(0,20000)}),signal:AbortSignal.timeout(3500),redirect:"error"});
 const data=await response.json();return response.ok&&typeof data.idMessage==="string";
 }catch{return false;}
}
