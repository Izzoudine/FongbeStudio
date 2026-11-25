"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <main className="min-h-[100dvh] flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-xl border border-border bg-panel p-5 space-y-4 sm:p-6"
      >
        <div>
          <h1 className="text-xl font-semibold"><span aria-hidden="true">📖</span> Fongbe Dataset Studio</h1>
          <p className="text-sm text-muted mt-1">
            Connexion transcripteur. Les comptes sont créés par l&apos;administrateur.
          </p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 rounded border border-control bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent sm:text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm">Mot de passe</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 rounded border border-control bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent sm:text-sm"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-err">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 w-full items-center justify-center rounded bg-accent px-4 py-2.5 font-semibold text-black hover:bg-accent2 hover:text-white disabled:opacity-50"
        >
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
