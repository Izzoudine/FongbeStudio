"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function UserMenu() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
    });
  }, []);

  async function onSignOut() {
    setBusy(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (!email) return null;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span
        className="hidden max-w-[160px] truncate text-muted sm:inline"
        title={email}
        aria-label="Utilisateur connecté"
      >
        {email}
      </span>
      <button
        type="button"
        onClick={onSignOut}
        disabled={busy}
        className="rounded border border-border px-2.5 py-1.5 text-xs hover:bg-panel2 disabled:opacity-50"
      >
        {busy ? "…" : "Déconnexion"}
      </button>
    </div>
  );
}
