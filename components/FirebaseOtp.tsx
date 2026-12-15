"use client";

import { useState } from "react";
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { useRouter } from "next/navigation";
import { firebaseAuth, firebaseReady } from "@/lib/firebase";

function friendlyFirebaseError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || "";
  if (code.includes("operation-not-allowed") || msg.includes("operation-not-allowed") || msg.includes("region")) {
    return (
      "Phone OTP is not fully enabled in Firebase. " +
      "1) Authentication → Sign-in method → Phone → Enable. " +
      "2) Add a test number +91… with a fixed 6-digit code. " +
      "3) Authorized domains: add this site host (including vercel.app preview URLs). " +
      "Spark plan cannot send real SMS — use the test number only."
    );
  }
  if (code.includes("invalid-app-credential") || msg.includes("invalid-app-credential")) {
    return "Firebase keys on Vercel are wrong or missing. Check NEXT_PUBLIC_FIREBASE_* and redeploy.";
  }
  if (code.includes("too-many-requests")) {
    return "Too many OTP tries. Wait a few minutes.";
  }
  if (code.includes("invalid-phone-number")) {
    return "Invalid phone. Enter 10 digits only (India)."
  }
  return msg || "Could not send OTP";
}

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
      const e164 =
        digits.startsWith("91") && digits.length >= 12 ? `+${digits}` : `+91${digits.slice(-10)}`;
      if (digits.replace(/^91/, "").length !== 10 && digits.length !== 10) {
        throw new Error("Enter a 10-digit mobile number.");
      }

      // Clear old verifier widget if any
      const host = document.getElementById("firebase-recaptcha");
      if (host) host.innerHTML = "";

      const verifier = new RecaptchaVerifier(auth, "firebase-recaptcha", { size: "invisible" });
      const result = await signInWithPhoneNumber(auth, e164, verifier);
      setConfirm(result);
    } catch (err) {
      setError(friendlyFirebaseError(err));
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
          <p className="muted" style={{ fontSize: "0.85rem" }}>
            Free Spark plan: add this number under Firebase → Authentication → Phone → Phone numbers for testing,
            with a fixed 6-digit code. Real SMS needs Blaze plan.
          </p>
        </form>
      ) : (
        <form onSubmit={verify} className="stack">
          <p className="good">Enter the 6-digit code (test number code from Firebase, or SMS if Blaze).</p>
          <input
            placeholder="6-digit OTP"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Checking…" : "Verify and enter"}
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
