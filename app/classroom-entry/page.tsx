import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {validCode} from "@/lib/classroom-qr";
import {ClassroomEntry} from "@/components/ClassroomEntry";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{code?:string}>}){const u=await getCurrentUser();const {code}=await searchParams;if(!u)return <main className="shell"><h2>Sign in first</h2><p>Login on your phone, then scan the current classroom QR again.</p><a href="/login">Student login</a></main>;if(u.role!=="student")redirect("/");if(!code||!validCode(code))return <main className="shell"><h2>QR expired or invalid</h2><p>Scan the latest classroom QR.</p></main>;return <ClassroomEntry code={code}/>;}
