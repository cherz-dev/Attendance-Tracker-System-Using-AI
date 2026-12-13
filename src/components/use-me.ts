import { useEffect, useState } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ensureProfile, type Profile } from "@/lib/attendance.functions";

export function useProfile() {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancel = false;
    ensureProfile({ data: { email: user.primaryEmail, name: user.displayName } })
      .then((p) => {
        if (!cancel) setProfile(p);
      })
      .catch((e: unknown) => {
        if (!cancel) setError(e instanceof Error ? e.message : "Could not load profile");
      });
    return () => {
      cancel = true;
    };
  }, [user]);

  return { user, isPending, profile, error };
}
