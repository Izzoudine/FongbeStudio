import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Run on every path except Next.js internals, static files, and the
    // backend rewrites (/api/* go to FastAPI — no session cookie to refresh).
    "/((?!_next/static|_next/image|favicon.ico|api/|cache/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
