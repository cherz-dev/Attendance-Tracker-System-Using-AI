import {hasClassroom} from "@/lib/classroom-qr";
import {redirect} from "next/navigation";
import {getCurrentUser} from "../../lib/auth";
import {Shell} from "../../components/Shell";
import {BiometricAttendance} from "../../components/BiometricAttendance";
export default async function Page(){const user=await getCurrentUser();if(!user)redirect("/login");if(user.role!=="student")redirect("/");return <Shell name={user.name} role={user.role}>{await hasClassroom(user.id)?<BiometricAttendance/>:<section className="card"><h2>Classroom QR required</h2><p>Scan the live classroom QR with your phone camera to unlock fingerprint attendance. Direct access is blocked.</p></section>}</Shell>;}
