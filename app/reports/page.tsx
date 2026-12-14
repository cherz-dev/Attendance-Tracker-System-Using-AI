import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { ReportsView } from "@/components/ReportsView";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "student") redirect("/scan");
  return (
    <Shell name={user.name} role={user.role}>
      <ReportsView />
    </Shell>
  );
}
