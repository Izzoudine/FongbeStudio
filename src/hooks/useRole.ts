"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Reads the caller's role from the Supabase user_metadata. Returns null while
 * loading, then true/false. Admin gating in the UI is convenience only — the
 * backend still enforces `require_role("admin")` on every admin route.
 */
export function useIsAdmin(): boolean | null {
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const role = (data.user?.user_metadata as { role?: string } | undefined)?.role;
        setAdmin(role === "admin");
      })
      .catch(() => setAdmin(false));
  }, []);
  return admin;
}
