import type { Metadata } from "next";
import Link from "next/link";
import { Analysis } from "@/components/Analysis";
import { UserMenu } from "@/components/UserMenu";

export const metadata: Metadata = { title: "Analyse du corpus" };

export default function AnalysisPage() {
  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base"><span aria-hidden="true">📊</span> Analyse du corpus</h1>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border px-2.5 py-2 text-sm hover:bg-panel2 sm:px-3"
            aria-label="Retour au tableau de bord"
            title="Retour au tableau de bord"
          >
            <span aria-hidden>🏠</span>
            <span>Accueil</span>
          </Link>
          <UserMenu />
        </div>
      </header>
      <Analysis />
    </main>
  );
}
