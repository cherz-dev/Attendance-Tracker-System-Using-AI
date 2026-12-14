"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const url = mode === "up" ? "/api/auth/signup" : "/api/auth/login";
      const body =
        mode === "up"
          ? { email, password, name }
          : { email, password, gate: "class" };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      if (data.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/scan");
      }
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
            Students · teachers · class reps
          </div>
          <h1 style={{ margin: "0.25rem 0" }}>Class desk</h1>
          <p className="muted">
            Sign in and scan your ID. Students, teachers, and the class rep all use this page.
          </p>
        </div>
        <form onSubmit={submit} className="stack">
          {mode === "up" && (
            <input
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Password (8+ characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in and scan"}
          </button>
        </form>
        <button
          type="button"
          className="btn secondary"
          onClick={() => setMode(mode === "up" ? "in" : "up")}
        >
          {mode === "up" ? "Already have an account? Sign in" : "New here? Create a student account"}
        </button>
        <Link href="/admin/login" className="muted" style={{ textAlign: "center" }}>
          Admin? Open the admin desk
        </Link>
      </div>
    </main>
  );
}
