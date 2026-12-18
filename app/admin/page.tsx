import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { AutomationDesk } from "@/components/AutomationDesk";
import { GreenDesk } from "@/components/GreenDesk";
import { TelegramDesk } from "@/components/TelegramDesk";
import { StudentRequests } from "@/components/StudentRequests";
import { AdminDesk } from "@/components/AdminDesk";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/");
  return (
    <Shell name={user.name} role={user.role}>
      <TelegramDesk />
      <GreenDesk />
      <AutomationDesk />
      <StudentRequests />
      <AdminDesk />
    </Shell>
  );
}
