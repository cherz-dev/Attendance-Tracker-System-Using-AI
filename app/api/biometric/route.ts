import {hasClassroom,consumeClassroom} from "@/lib/classroom-qr";
import {notifyTelegram} from "@/lib/telegram";
import { NextResponse } from "next/server";
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import { getCurrentUser } from "../../../lib/auth";
import { query } from "../../../lib/db";
import { recordScan } from "../../../lib/attendance";
export const runtime="nodejs";
const origin=process.env.PASSKEY_ORIGIN || "https://attendance-tracker-system-using-ai.vercel.app";
const rpID=new URL(origin).hostname;
type Key={credential_id:string;public_key:string;counter:string};
export async function POST(req:Request){
 try{
 const user=await getCurrentUser();
 if(!user || user.role!=="student" || !user.roll_no) return NextResponse.json({error:"Student login required"},{status:403});
 if(req.headers.get("origin")!==origin)return NextResponse.json({error:"Invalid origin"},{status:403});
 const active=await query("select roll_no from students where roll_no=$1 and active=true",[user.roll_no]);
 if(!active.length)return NextResponse.json({error:"Student inactive"},{status:403});
 const {action,response}=await req.json();
 if((action==="authenticate-options"||action==="authenticate-verify")&&!await hasClassroom(user.id))return NextResponse.json({error:"Scan a valid classroom QR first."},{status:403});
 const keys=await query<Key>("select credential_id,public_key,counter from attendance_passkeys where user_id=$1",[user.id]);
 if(action==="status")return NextResponse.json({registered:keys.length>0});
 if(action==="register-options" || action==="authenticate-options"){
 const registration=action==="register-options";
 if(registration && keys.length)return NextResponse.json({error:"Already registered. Ask admin to reset."},{status:409});
 if(!registration && !keys.length)return NextResponse.json({error:"Register first"},{status:400});
 const options=registration?await generateRegistrationOptions({rpName:"Hallmark Attendance",rpID,userName:user.email,userID:new TextEncoder().encode(String(user.id)),attestationType:"none",authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"preferred",userVerification:"required"}}):await generateAuthenticationOptions({rpID,timeout:45000,userVerification:"required",allowCredentials:keys.map(k=>({id:k.credential_id,transports:["internal"]}))});
 await query("insert into attendance_passkey_challenges(user_id,challenge,purpose,expires_at) values($1,$2,$3,now()+interval '3 minutes') on conflict(user_id) do update set challenge=excluded.challenge,purpose=excluded.purpose,expires_at=excluded.expires_at",[user.id,options.challenge,registration?"register":"authenticate"]);
 return NextResponse.json(options);
 }
 if(action!=="register-verify" && action!=="authenticate-verify")return NextResponse.json({error:"Unknown action"},{status:400});
 const registration=action==="register-verify";
 const [challenge]=await query<{challenge:string}>("delete from attendance_passkey_challenges where user_id=$1 and purpose=$2 and expires_at>now() returning challenge",[user.id,registration?"register":"authenticate"]);
 if(!challenge)return NextResponse.json({error:"Challenge expired. Try again."},{status:400});
 if(registration){
 if(keys.length)return NextResponse.json({error:"Already registered"},{status:409});
 const result=await verifyRegistrationResponse({response,expectedChallenge:challenge.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
 if(!result.verified||!result.registrationInfo)throw new Error("Verification failed");
 const c=result.registrationInfo.credential;
 await query("insert into attendance_passkeys(credential_id,user_id,public_key,counter) values($1,$2,$3,$4)",[c.id,user.id,Buffer.from(c.publicKey).toString("base64url"),c.counter]);
 await notifyTelegram("Passkey registered",user.roll_no);
 return NextResponse.json({ok:true});
 }
 const key=keys.find(k=>k.credential_id===response?.id);
 if(!key)throw new Error("Unknown credential");
 const result=await verifyAuthenticationResponse({response,expectedChallenge:challenge.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,credential:{id:key.credential_id,publicKey:new Uint8Array(Buffer.from(key.public_key,"base64url")),counter:Number(key.counter)}});
 if(!result.verified)throw new Error("Verification failed");
 const updated=await query("update attendance_passkeys set counter=$1 where credential_id=$2 and user_id=$3 and counter=$4 returning credential_id",[result.authenticationInfo.newCounter,key.credential_id,user.id,key.counter]);
 if(!updated.length)throw new Error("Credential changed");
 if(!await consumeClassroom(user.id))return NextResponse.json({error:"Classroom QR expired or already used. Scan again."},{status:403});
 return NextResponse.json(await recordScan(user.roll_no,"passkey:"+key.credential_id,user));
 }catch(e){await notifyTelegram("Biometric error","Verification operation failed");console.error("Passkey operation failed",e instanceof Error?e.message:"unknown");return NextResponse.json({error:"Biometric operation failed. Check setup or try again."},{status:400});}
}