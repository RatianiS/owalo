import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { AdminShell } from "@/components/admin/shell";
import { getSession } from "@/lib/admin/auth";
import { fontVariables } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "ადმინ პანელი — Owala Space", template: "%s — ადმინ პანელი · Owala Space" },
  // Nothing here is for a search engine.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

/**
 * The admin panel is a shell of its own beside the shop's (`[lang]/layout.tsx`): Georgian only, at /admin
 * without a language prefix. Every address under it shows the sign-in form until the visitor has signed in,
 * and the panel from then on.
 *
 * This only decides what is drawn. A layout is not run again when the visitor moves from one admin page to
 * the next, so every page and every server action checks the session itself before it reads or changes anything.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();

  return (
    <html lang="ka" className={fontVariables}>
      {/* The grey that stands behind the shop's product photos; the panel's cards are white on it. */}
      <body className="min-h-dvh bg-fog">{session ? <AdminShell session={session}>{children}</AdminShell> : <LoginForm />}</body>
    </html>
  );
}
