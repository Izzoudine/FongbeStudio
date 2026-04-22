import Link from "next/link";
import { Picker } from "@/components/Picker";

export default function HomePage() {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-border bg-panel px-5 py-3">
        <h1 className="text-base font-semibold m-0">📖 Fongbe Dataset Studio</h1>
        <div className="flex items-center gap-4">
          <Link href="/analysis" className="rounded border border-border px-3 py-1.5 text-sm hover:bg-panel2">
            📊 Analyse du corpus
          </Link>
          <span className="text-muted text-sm">FON13 · bible.com</span>
        </div>
      </header>
      <Picker />
    </main>
  );
}
