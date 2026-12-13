"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AddStudentForm() {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rollNo: String(fd.get("roll")),
        name: String(fd.get("name")),
        course: String(fd.get("course") || "B.Sc Artificial Intelligence"),
        parentPhone: String(fd.get("phone") || ""),
      }),
    });
    const data = await res.json();
    if (!res.ok) setMsg(data.error || "Failed");
    else {
      setMsg(`Saved ${data.roll}`);
      e.currentTarget.reset();
      router.refresh();
    }
  }

  return (
    <form className="card stack" onSubmit={onSubmit}>
      <input name="roll" required placeholder="Roll number" />
      <input name="name" required placeholder="Student name" />
      <input name="course" placeholder="Course" defaultValue="B.Sc Artificial Intelligence" />
      <input name="phone" placeholder="Parent phone (optional)" />
      <button className="btn" type="submit">
        Save student
      </button>
      {msg && <p style={{ fontWeight: 600 }}>{msg}</p>}
    </form>
  );
}
