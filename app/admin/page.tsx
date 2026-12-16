import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { AdminDesk } from "@/components/AdminDesk";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/");
  return (
    <Shell name={user.name} role={user.role}>
      <p className="muted">WhatsApp integration is reserved for V2.</p>
      <AdminDesk />
    </Shell>
  );
}
