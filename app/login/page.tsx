"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
      router.push("/");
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
        <div>
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase" }}>
            Teachers and class reps
          </div>
          <h1 style={{ margin: "0.25rem 0" }}>Staff desk</h1>
          <p className="muted">Students do not need an account. They scan the ID directly.</p>
        </div>
        <Link href="/scan" className="btn" style={{ textAlign: "center" }}>
          Student scan — no login
        </Link>
        <form onSubmit={submit} className="stack">
          <input type="email" placeholder="Staff email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="error">{error}</p>}
          <button className="btn secondary" disabled={busy} type="submit">{busy ? "Please wait…" : "Staff sign in"}</button>
        </form>
        <Link href="/admin/login" className="muted" style={{ textAlign: "center" }}>Admin desk</Link>
      </div>
    </main>
  );
}
