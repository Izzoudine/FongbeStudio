import { Picker } from "@/components/Picker";

export default function HomePage() {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-border bg-panel px-5 py-3">
        <h1 className="text-base font-semibold m-0">📖 Fongbe Dataset Studio</h1>
        <span className="text-muted text-sm">FON13 · bible.com</span>
      </header>
      <Picker />
    </main>
  );
}
