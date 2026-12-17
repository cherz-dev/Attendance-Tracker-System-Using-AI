import {NextResponse} from "next/server";
import {automationTick} from "@/lib/automation";
import {requireUser} from "@/lib/auth";
export const maxDuration=60;
export async function POST(req:Request){try{await requireUser(["admin"]);}catch{return NextResponse.json({error:"Forbidden"},{status:403});}if(req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({error:"Invalid origin"},{status:403});try{return NextResponse.json(await automationTick());}catch{return NextResponse.json({error:"Automation failed. Apply migration 006 and check database."},{status:500});}}
export async function GET(req:Request){if(!process.env.CRON_SECRET||req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET)return NextResponse.json({error:"Forbidden"},{status:403});try{return NextResponse.json(await automationTick());}catch{return NextResponse.json({error:"Automation failed"},{status:500});}}
