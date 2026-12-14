"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export function Shell({
  name,
  role,
  children,
}: {
  name: string;
  role: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const links = [
    { href: "/", label: "Board" },
    { href: "/scan", label: "Scan" },
    { href: "/people", label: "People" },
    { href: "/ranking", label: "Ranking" },
  ];
  if (role === "admin") links.push({ href: "/admin", label: "Admin" });

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(role === "admin" ? "/admin/login" : "/login");
    router.refresh();
  }

  return (
    <div>
      <header className="app">
        <div style={{ marginRight: "auto" }}>
          <strong>Hallmark</strong>
          <div className="muted">Class attendance · {role}</div>
        </div>
        <nav>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
              {l.label}
            </Link>
          ))}
        </nav>
        <span className="muted">{name}</span>
        <button className="btn secondary" type="button" onClick={() => void logout()}>
          Logout
        </button>
      </header>
      <main className="shell">{children}</main>
    </div>
  );
}
