import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

export const metadata: Metadata = {
  // One distinct title per page (WCAG 2.4.2): pages set their own part.
  title: { default: "Fongbe Dataset Studio", template: "%s — Fongbe Dataset Studio" },
  description: "Align Fongbe Bible audio with transcriptions to build an ASR corpus.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Do not set maximumScale / userScalable — users must be able to zoom.
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
