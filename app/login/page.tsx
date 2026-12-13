"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("up");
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
        mode === "up" ? { email, password, name } : { email, password };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
    <main className="shell" style={{ maxWidth: 420, paddingTop: "3rem" }}>
      <div className="card stack">
        <div>
          <div className="muted" style={{ fontWeight: 700, textTransform: "uppercase" }}>
            St. Joseph&apos;s class desk
          </div>
          <h1 style={{ margin: "0.25rem 0" }}>Hallmark Attendance</h1>
          <p className="muted">
            First account becomes admin. Later accounts start as student.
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
            {busy ? "Please wait…" : mode === "up" ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          className="btn secondary"
          onClick={() => setMode(mode === "up" ? "in" : "up")}
        >
          {mode === "up" ? "Already have an account? Sign in" : "Need an account? Create one"}
        </button>
      </div>
    </main>
  );
}
