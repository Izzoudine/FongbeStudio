import type { Metadata } from "next";

// Page title (WCAG 2.4.2) — the page itself is a client component.
// Full title: the parent admin layout sets a plain title, which stops the root template.
export const metadata: Metadata = { title: { absolute: "Alignement automatique (admin) — Fongbe Dataset Studio" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
