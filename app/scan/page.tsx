import { getCurrentUser } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import { ScanClient } from "@/components/ScanClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ScanPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <main className="shell">
        <><p className="muted" style={{fontSize:"0.75rem"}}>Scanner build: Mobile Photo v4</p><ScanClient /></>
      </main>
    );
  }
  return (
    <Shell name={user.name} role={user.role}>
      <ScanClient />
    </Shell>
  );
}
