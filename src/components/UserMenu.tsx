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
      <span className="hidden max-w-[160px] truncate text-muted md:inline" title={email}>
        {/* aria-label is ignored on a span without a role (WCAG 4.1.2): the
            context is given as screen-reader-only text instead. */}
        <span className="sr-only">Connecté en tant que </span>
        {email}
      </span>
      <button
        type="button"
        onClick={onSignOut}
        disabled={busy}
        aria-label="Déconnexion"
        title={`Déconnexion (${email})`}
        className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-xs hover:bg-panel2 disabled:opacity-50"
      >
        {busy ? (
          "…"
        ) : (
          <>
            <span className="sm:hidden" aria-hidden>⎋</span>
            <span className="hidden sm:inline">Déconnexion</span>
          </>
        )}
      </button>
    </div>
  );
}
