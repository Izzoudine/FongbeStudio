"use client";
import Link from "next/link";
import { useIsAdmin } from "@/hooks/useRole";

/** Home-page link to the whole-book download page — admins only. */
export function DownloadLink() {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  return (
    <Link
      href="/telechargement"
      className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
      aria-label="Page de téléchargement"
    >
      📥
      <span className="hidden sm:inline">&nbsp;Téléchargement</span>
      <span className="sm:hidden">&nbsp;DL</span>
    </Link>
  );
}
