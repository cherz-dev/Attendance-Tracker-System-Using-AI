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
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}><a className="btn secondary" href="/login">Student / Staff Login</a><a className="btn secondary" href="/biometric">Biometric Attendance</a><a className="btn secondary" href="/student-account">Create Account / Reset Password</a><a className="btn secondary" href="/admin/login">Admin Login</a></div>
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
