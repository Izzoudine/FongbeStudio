"use client";
import Link from "next/link";
import { useIsAdmin } from "@/hooks/useRole";

/** Home-page link to the admin dashboard — admins only. */
export function AdminLink() {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  return (
    <Link
      href="/admin"
      className="inline-flex min-h-11 items-center rounded border border-border px-3 py-2 text-sm hover:bg-panel2"
      aria-label="Espace admin"
    >
      🛠️
      <span className="hidden sm:inline">&nbsp;Admin</span>
    </Link>
  );
}
