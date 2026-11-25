import type { Metadata } from "next";
import Link from "next/link";
import { InProgressSessions } from "@/components/InProgressSessions";
import { Picker } from "@/components/Picker";
import { UserMenu } from "@/components/UserMenu";
import { AdminLink } from "@/components/AdminLink";

// Root segment: the layout template does not apply here, so the full title is given.
export const metadata: Metadata = { title: { absolute: "Choisir un chapitre — Fongbe Dataset Studio" } };

export default function HomePage() {
  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 sm:px-4 sm:py-3 md:px-5">
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold m-0 md:text-base"><span aria-hidden="true">📖</span> Fongbe Dataset Studio</h1>
        <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4">
          <Link
            href="/analysis"
            className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
          >
            📊 <span className="hidden sm:inline">&nbsp;Analyse du corpus</span>
            <span className="sm:hidden">&nbsp;Analyse</span>
          </Link>
          <Link
            href="/mon-travail"
            className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
            aria-label="Mon travail"
          >
            📋
            <span className="hidden sm:inline">&nbsp;Mon travail</span>
          </Link>
          <AdminLink />
          <span className="hidden md:inline text-muted text-sm">FON13 · bible.com</span>
          <UserMenu />
        </div>
      </header>
      <InProgressSessions />
      <Picker />
    </main>
  );
}
