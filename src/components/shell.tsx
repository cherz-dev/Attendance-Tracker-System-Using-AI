import { Link, useRouterState } from "@tanstack/react-router";
import { UserButton } from "@/lib/auth/gates";
import type { Role } from "@/lib/attendance.functions";

const links = [
  { to: "/", label: "Board" },
  { to: "/scan", label: "Scan" },
  { to: "/people", label: "People" },
  { to: "/mine", label: "My record" },
] as const;

export function Shell({
  role,
  name,
  children,
}: {
  role: Role;
  name: string;
  children: React.ReactNode;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-auto">
            <p className="font-display text-lg leading-none">Hallmark</p>
            <p className="text-sm text-muted">Class attendance · {role}</p>
          </div>
          <nav className="flex flex-wrap gap-1">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${path === l.to ? "bg-primary text-primary-fg" : "text-ink hover:bg-bg"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <span className="text-sm text-muted">{name}</span>
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
