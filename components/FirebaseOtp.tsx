"use client";

import { useState } from "react";
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { useRouter } from "next/navigation";
import { firebaseAuth, firebaseReady } from "@/lib/firebase";

export function FirebaseOtp() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<ConfirmationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (!firebaseReady()) throw new Error("Add the Firebase keys on Vercel, then redeploy.");
      const auth = firebaseAuth();
      const digits = phone.replace(/\D/g, "");
      const e164 = digits.startsWith("91") && digits.length > 10 ? `+${digits}` : `+91${digits}`;
      if (e164.length < 13) throw new Error("Enter a 10-digit mobile number.");
      const verifier = new RecaptchaVerifier(auth, "firebase-recaptcha", { size: "invisible" });
      const result = await signInWithPhoneNumber(auth, e164, verifier);
      setConfirm(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm) return;
    setBusy(true);
    setError(null);
    try {
      const cred = await confirm.confirm(code.trim());
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wrong OTP");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div id="firebase-recaptcha" />
      {!confirm ? (
        <form onSubmit={send} className="stack">
          <input
            inputMode="tel"
            placeholder="Admin mobile, 10 digits"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Sending…" : "Send Firebase OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="stack">
          <p className="good">OTP sent. Enter the 6-digit code.</p>
          <input placeholder="6-digit OTP" value={code} onChange={(e) => setCode(e.target.value)} required />
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Checking…" : "Verify and enter"}
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
