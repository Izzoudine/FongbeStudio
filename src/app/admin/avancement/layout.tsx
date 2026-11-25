import type { Metadata } from "next";

// Page title (WCAG 2.4.2) — the page itself is a client component.
export const metadata: Metadata = { title: "Avancement (admin)" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
