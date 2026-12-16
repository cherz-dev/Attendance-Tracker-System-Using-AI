import {redirect} from "next/navigation";
import {getCurrentUser} from "../../lib/auth";
import {Shell} from "../../components/Shell";
import {BiometricAttendance} from "../../components/BiometricAttendance";
export default async function Page(){const user=await getCurrentUser();if(!user)redirect("/login");if(user.role!=="student")redirect("/");return <Shell name={user.name} role={user.role}><BiometricAttendance/></Shell>;}
