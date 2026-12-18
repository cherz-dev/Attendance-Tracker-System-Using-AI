import {redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {Shell} from "@/components/Shell";
import {ClassroomQR} from "@/components/ClassroomQR";
export default async function Page(){const u=await getCurrentUser();if(!u)redirect("/login");if(!["admin","teacher","rep"].includes(u.role))redirect("/");return <Shell name={u.name} role={u.role}><ClassroomQR/></Shell>;}
