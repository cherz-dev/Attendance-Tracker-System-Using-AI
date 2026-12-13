"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function BoardActions() {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);

  async function publish(kind: "morning" | "after_break") {
    const res = await fetch("/api/absentees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    const data = await res.json();
    if (res.ok) {
      setNote(data.body);
      router.refresh();
    } else {
      setNote(data.error || "Failed");
    }
  }

  return (
    <div className="stack">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button className="btn secondary" type="button" onClick={() => void publish("morning")}>
          Morning absentees
        </button>
        <button className="btn secondary" type="button" onClick={() => void publish("after_break")}>
          After-break list
        </button>
      </div>
      {note && (
        <pre className="card" style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>
          {note}
        </pre>
      )}
    </div>
  );
}
