import Link from "next/link";
import { Analysis } from "@/components/Analysis";
import { UserMenu } from "@/components/UserMenu";

export default function AnalysisPage() {
  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-4 py-3 md:px-5">
        <h1 className="text-sm font-semibold m-0 md:text-base">📊 Analyse du corpus</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
            aria-label="Retour au picker"
          >
            <span className="sm:hidden">←</span>
            <span className="hidden sm:inline">← Picker</span>
          </Link>
          <UserMenu />
        </div>
      </header>
      <Analysis />
    </main>
  );
}
