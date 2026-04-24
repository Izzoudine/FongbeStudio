import Link from "next/link";
import { Picker } from "@/components/Picker";
import { UserMenu } from "@/components/UserMenu";

export default function HomePage() {
  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-panel px-4 py-3 md:px-5">
        <h1 className="text-sm font-semibold m-0 md:text-base">📖 Fongbe Dataset Studio</h1>
        <div className="flex items-center gap-3 md:gap-4">
          <Link
            href="/analysis"
            className="rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
          >
            📊 <span className="hidden sm:inline">Analyse du corpus</span>
            <span className="sm:hidden">Analyse</span>
          </Link>
          <span className="hidden md:inline text-muted text-sm">FON13 · bible.com</span>
          <UserMenu />
        </div>
      </header>
      <Picker />
    </main>
  );
}
