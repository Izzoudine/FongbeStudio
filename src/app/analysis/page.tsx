import Link from "next/link";
import { Analysis } from "@/components/Analysis";

export default function AnalysisPage() {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-border bg-panel px-5 py-3">
        <h1 className="text-base font-semibold m-0">📊 Analyse du corpus</h1>
        <Link href="/" className="rounded border border-border px-3 py-1.5 text-sm hover:bg-panel2">
          ← Picker
        </Link>
      </header>
      <Analysis />
    </main>
  );
}
