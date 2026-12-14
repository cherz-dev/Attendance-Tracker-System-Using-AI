"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [shown, setShown] = useState<string | null>(null);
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
    setShown(null);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setShown(data.otp);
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
      setShown(null);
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
        <div>
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase" }}>
            Full control
          </div>
          <h1 style={{ margin: "0.25rem 0" }}>Admin desk</h1>
          <p className="muted">Students do not log in. They open Scan and show the ID.</p>
        </div>

        {mode === "in" ? (
          <form onSubmit={signIn} className="stack">
            <input type="email" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {error && <p className={error.includes("updated") ? "muted" : "error"}>{error}</p>}
            <button className="btn" disabled={busy} type="submit">{busy ? "Please wait…" : "Enter admin desk"}</button>
            <button className="btn secondary" type="button" onClick={() => { setMode("forgot"); setError(null); }}>Forgot password</button>
          </form>
        ) : (
          <form onSubmit={reset} className="stack">
            <input type="email" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <button className="btn secondary" type="button" disabled={busy || !email} onClick={() => void sendOtp()}>
              Send OTP
            </button>
            {shown && (
              <p style={{ fontWeight: 800, fontSize: "1.4rem", letterSpacing: "0.2em" }}>
                OTP {shown}
              </p>
            )}
            <input placeholder="Enter OTP" value={otp} onChange={(e) => setOtp(e.target.value)} required />
            <input type="password" placeholder="New password (8+)" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
            {error && <p className="error">{error}</p>}
            <button className="btn" disabled={busy} type="submit">Set new password</button>
            <button className="btn secondary" type="button" onClick={() => setMode("in")}>Back to sign in</button>
          </form>
        )}

        <Link href="/scan" className="muted" style={{ textAlign: "center" }}>Student? Scan without login</Link>
      </div>
    </main>
  );
}
