"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/components/PasswordField";
import { FirebaseOtp } from "@/components/FirebaseOtp";

export default function AdminLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, gate: "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function sendOtp() {
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setMode("in");
      setSent(false);
      setOtp("");
      setPassword("");
      setError("Password updated. Sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell" style={{ maxWidth: 440, paddingTop: "3rem" }}>
      <div className="card stack" style={{ borderColor: "#9a3412" }}>
        <h1 style={{ margin: 0 }}>Admin desk</h1>
        <p className="muted">Login with Firebase SMS OTP, or with email and password.</p>
        <FirebaseOtp />
        {mode === "in" ? (
          <form onSubmit={signIn} className="stack">
            <input type="email" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <PasswordField value={password} onChange={setPassword} placeholder="Password" required />
            {error && <p className={error.includes("updated") ? "muted" : "error"}>{error}</p>}
            <button className="btn secondary" disabled={busy} type="submit">{busy ? "Please wait…" : "Email sign in"}</button>
            <button className="btn secondary" type="button" onClick={() => { setMode("forgot"); setError(null); }}>Forgot password</button>
          </form>
        ) : (
          <form onSubmit={reset} className="stack">
            <input type="email" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <button className="btn secondary" type="button" disabled={busy || !email} onClick={() => void sendOtp()}>Email me an OTP</button>
            {sent && <p className="good">OTP sent to {email}. Check inbox and spam. It expires in 10 minutes.</p>}
            <input placeholder="OTP from email" value={otp} onChange={(e) => setOtp(e.target.value)} required />
            <PasswordField value={password} onChange={setPassword} placeholder="New password (8+)" required minLength={8} />
            {error && <p className="error">{error}</p>}
            <button className="btn" disabled={busy} type="submit">Set new password</button>
            <button className="btn secondary" type="button" onClick={() => setMode("in")}>Back to sign in</button>
          </form>
        )}
        <Link href="/scan" className="muted" style={{ textAlign: "center" }}>Student scan</Link>
      </div>
    </main>
  );
}
