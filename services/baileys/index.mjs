import makeWASocket,{useMultiFileAuthState,DisconnectReason} from '@whiskeysockets/baileys';
import pg from 'pg';
import QRCode from 'qrcode';
import pino from 'pino';
import fs from 'node:fs';
process.umask(0o077);
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
const dir=process.env.WA_AUTH_DIR||'./auth';
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const {state,saveCreds}=await useMultiFileAuthState(dir);
let sock,ready=false,status='connecting',qr=null,account=null,busy=false,connecting=false;
async function publish(){await pool.query('update wa_bridge set status=$1,qr=$2,account=$3,updated_at=now() where id=1',[status,qr,account]);}
async function connect(){if(connecting)return;connecting=true;try{
ready=false;status='connecting';qr=null;await publish();
const current=makeWASocket({auth:state,logger:pino({level:'silent'}),markOnlineOnConnect:false});
sock=current;current.ev.on('creds.update',saveCreds);
current.ev.on('connection.update',async u=>{if(sock!==current)return;try{
if(u.qr){qr=await QRCode.toDataURL(u.qr);status='scan QR';}
if(u.connection==='open'){ready=true;status='ready';qr=null;account=current.user?.id||null;}
if(u.connection==='close'){ready=false;qr=null;account=null;const loggedOut=u.lastDisconnect?.error?.output?.statusCode===DisconnectReason.loggedOut;status=loggedOut?'logged out':'reconnecting';if(!loggedOut)setTimeout(()=>{if(sock===current)void connect().catch(console.error);},5000);}
await publish();}catch(e){console.error('Status update failed');}});
}finally{connecting=false;}}
await connect();
setInterval(async()=>{if(busy)return;busy=true;try{
const {rows}=await pool.query('update wa_bridge set restart_requested=false where id=1 and restart_requested=true returning id');
if(rows.length){const old=sock;sock=null;old?.end(undefined);await connect();}
await publish();if(!ready)return;
const {rows:[job]}=await pool.query("update wa_jobs set status='sending',updated_at=now() where id=(select id from wa_jobs where status='queued' order by id for update skip locked limit 1) returning *");
if(!job)return;
try{await sock.sendMessage(job.phone+'@s.whatsapp.net',{text:job.message});await pool.query("update wa_jobs set status='submitted',updated_at=now() where id=$1",[job.id]);}catch{await pool.query("update wa_jobs set status='failed',error='Send failed; check connection before retry',updated_at=now() where id=$1",[job.id]);}
}catch{console.error('Bridge polling failed');}finally{busy=false;}},5000);
