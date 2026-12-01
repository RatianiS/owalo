"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, Suspense } from "react";
import { Globe } from "lucide-react";
import { LOCALE_COOKIE, locales, switchLocalePath, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { focusRing, focusRingOnDark } from "./header/styles";
import { useI18n } from "./i18n-provider";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Remembers the choice, so a visit without a language in the address lands on it (see `middleware.ts`). */
function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
}

type LanguageSwitchProps = {
  /** "pill": ქარ | ENG among the header's buttons. "bar": the full names on the band that closes the page. */
  look?: "pill" | "bar";
};

/** The page the visitor is on, in the other language. */
export function LanguageSwitch(props: LanguageSwitchProps) {
  // The query string is only known in the browser; until then the links go without it.
  return (
    <Suspense fallback={<Languages {...props} query="" />}>
      <LanguagesWithQuery {...props} />
    </Suspense>
  );
}

function LanguagesWithQuery(props: LanguageSwitchProps) {
  // Keeps what the visitor has picked on a product page (?Color=…&Size=…).
  return <Languages {...props} query={useSearchParams().toString()} />;
}

function Languages({ look = "pill", query }: LanguageSwitchProps & { query: string }) {
  const { locale, messages } = useI18n();
  const pathname = usePathname();
  const bar = look === "bar";

  return (
    <nav
      aria-label={messages.nav.language}
      className={bar ? "flex h-[50px] items-center justify-center gap-2 bg-harbor text-white" : "flex rounded-xl bg-mist"}
    >
      {bar && <Globe aria-hidden className="size-6 shrink-0" />}
      {locales.map((to, index) => (
        <Fragment key={to}>
          {bar && index > 0 && <span aria-hidden>|</span>}
          <Link
            href={`${switchLocalePath(pathname, to)}${query && `?${query}`}`}
            // The address changes with every colour picked; fetching each of them ahead would be wasted.
            prefetch={false}
            lang={to}
            hrefLang={to}
            // The pill has room for three letters only; the name in full is what it is called.
            title={bar ? undefined : messages.languages[to]}
            aria-label={bar ? undefined : messages.languages[to]}
            aria-current={to === locale ? "true" : undefined}
            onClick={() => rememberLocale(to)}
            className={cn(
              "inline-flex items-center justify-center",
              bar
                ? cn("min-h-10 rounded-md px-1 hover:underline", focusRingOnDark, to === locale && "font-bold")
                : cn(
                    "h-11 min-w-12 rounded-xl px-3 text-sm font-bold transition-colors",
                    focusRing,
                    to === locale ? "bg-ink text-white" : "text-ink hover:bg-line",
                  ),
            )}
          >
            {bar ? messages.languages[to] : messages.languagesShort[to]}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}
