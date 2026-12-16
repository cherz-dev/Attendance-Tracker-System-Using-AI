"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/components/PasswordField";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, gate: "class" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      router.push(data.role === "student" ? "/biometric" : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell" style={{ maxWidth: 440, paddingTop: "3rem" }}>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>Student / Staff Login</h1>
        <p className="muted">Students can request an account and sign in after admin approval. OCR scanning remains available without login.</p>
        <Link href="/scan" className="btn" style={{ textAlign: "center" }}>Open student scan</Link>
        <form onSubmit={submit} className="stack">
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <PasswordField value={password} onChange={setPassword} placeholder="Password" required />
          {error && <p className="error">{error}</p>}
          <button className="btn secondary" disabled={busy} type="submit">{busy ? "Please wait…" : "Sign in"}</button>
        </form>
        <Link href="/student-account" className="btn secondary" style={{textAlign:"center"}}>Create student account / Forgot password</Link>
        <Link href="/admin/login" className="muted" style={{ textAlign: "center" }}>Admin desk</Link>
      </div>
    </main>
  );
}
