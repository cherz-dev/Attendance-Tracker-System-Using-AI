import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { ScanClient } from "@/components/ScanClient";

export const dynamic = "force-dynamic";

export default async function ScanPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role === "student") {
    return (
      <Shell name={user.name} role={user.role}>
        <p>Scanning is for teacher, admin, or class rep.</p>
      </Shell>
    );
  }

  return (
    <Shell name={user.name} role={user.role}>
      <ScanClient />
    </Shell>
  );
}
