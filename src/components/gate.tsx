import { RedirectToSignIn } from "@/lib/auth/gates";
import { useProfile } from "./use-me";
import { Shell } from "./shell";

export function Authed({
  children,
}: {
  children: (profile: NonNullable<ReturnType<typeof useProfile>["profile"]>) => React.ReactNode;
}) {
  const { user, isPending, profile, error } = useProfile();
  if (isPending || (user && !profile && !error)) {
    return <p className="p-8 text-muted">Loading your desk…</p>;
  }
  if (!user) return <RedirectToSignIn />;
  if (error || !profile) return <p className="p-8 text-bad">{error ?? "No profile"}</p>;
  return (
    <Shell role={profile.role} name={profile.name || profile.email || "Signed in"}>
      {children(profile)}
    </Shell>
  );
}
