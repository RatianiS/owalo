import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ExternalLink, KeyRound } from "lucide-react";
import { Wordmark } from "@/components/header/wordmark";
import type { Session } from "@/lib/admin/auth";
import { newsCount } from "@/lib/admin/news";
import { cn } from "@/lib/cn";
import { errorKind } from "@/lib/mongodb";
import { AdminNav, LogoutButton } from "./nav";
import { container, focusRing, textLink } from "./styles";
import { CountMark } from "./tabs";

/**
 * How many models have something new of Owala's waiting, as a mark beside the products' name in the header.
 * It asks the database, so it comes in after the header is drawn rather than holding it up; without the
 * database there is simply no mark.
 */
async function NewsMark() {
  let count = 0;
  try {
    count = await newsCount();
  } catch (error) {
    console.error(`[admin] news not counted: ${errorKind(error)}`);
  }
  return count > 0 ? <CountMark>{count}</CountMark> : null;
}

/**
 * What stands around every page of the admin panel: the shop's name, the panel's sections, the way to the
 * site and the way out. Its header follows the shop's own — a white band with a hairline, 60px, and below
 * `xl` a second row of chips.
 */
export function AdminShell({ session, children }: { session: Session; children: ReactNode }) {
  const news = (
    <Suspense fallback={null}>
      <NewsMark />
    </Suspense>
  );

  return (
    <div data-admin-shell className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className={cn(container, "flex h-[60px] items-center gap-3 xl:gap-6")}>
          <Link href="/admin" prefetch={false} aria-label="ადმინ პანელი — მიმოხილვა" className={cn("flex items-center gap-2 rounded-md", focusRing)}>
            <Wordmark className="text-2xl" />
            <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] leading-4 font-bold text-white">ადმინი</span>
          </Link>
          <AdminNav look="bar" news={news} />
          <div className="ml-auto flex items-center gap-1">
            <span className="mr-2 hidden text-sm text-slate md:inline">{session.username}</span>
            {/* The shop is another shell of the site: it opens in a tab of its own, beside the panel. */}
            <Link
              href="/"
              target="_blank"
              prefetch={false}
              className={cn("inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm text-ink transition-colors hover:bg-haze", focusRing)}
            >
              საიტი
              <ExternalLink aria-hidden className="size-4" />
            </Link>
            <LogoutButton />
          </div>
        </div>
        <AdminNav look="chips" news={news} />
      </header>

      {session.temporary && (
        <p className="bg-amber-100 px-4 py-2.5 text-center text-sm text-amber-950">
          <KeyRound aria-hidden className="mr-1.5 inline size-4 align-[-3px]" />
          შესული ხარ დროებითი პაროლით.{" "}
          <Link href="/admin/settings" prefetch={false} className={textLink}>
            შეცვალე პაროლი
          </Link>
        </p>
      )}

      <main className={cn(container, "flex-1 py-6 md:py-8")}>{children}</main>
    </div>
  );
}
