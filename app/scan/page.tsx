import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { ScanClient } from "@/components/ScanClient";

export const dynamic = "force-dynamic";

export default async function ScanPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <main className="shell">
        <ScanClient />
      </main>
    );
  }
  return (
    <Shell name={user.name} role={user.role}>
      <ScanClient />
    </Shell>
  );
}
