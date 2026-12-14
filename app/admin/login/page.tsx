"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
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

  return (
    <main className="shell" style={{ maxWidth: 440, paddingTop: "3rem" }}>
      <div className="card stack" style={{ borderColor: "#9a3412" }}>
        <div>
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase" }}>
            Full control
          </div>
          <h1 style={{ margin: "0.25rem 0" }}>Admin desk</h1>
          <p className="muted">
            Members, students, scans, and wipe tools. Student accounts cannot enter here.
          </p>
        </div>
        <form onSubmit={submit} className="stack">
          <input
            type="email"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Please wait…" : "Enter admin desk"}
          </button>
        </form>
        <Link href="/login" className="muted" style={{ textAlign: "center" }}>
          Student, teacher, or rep? Use the class desk
        </Link>
      </div>
    </main>
  );
}
