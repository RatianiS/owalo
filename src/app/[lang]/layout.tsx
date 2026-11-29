import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import { CartPanel } from "@/components/cart/cart-panel";
import { CartProvider } from "@/components/cart/cart-provider";
import { focusRing, primaryButton } from "@/components/header/styles";
import { I18nProvider } from "@/components/i18n-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isLocale, localePath, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { cn } from "@/lib/cn";
import { ORDERS_OPEN } from "@/lib/shop";
import { fontVariables } from "../fonts";
import "../globals.css";

type Props = { params: Promise<{ lang: string }> };

// The site speaks two languages. Another prefix is turned away below, not with `dynamicParams = false`:
// that would hold for every page under this layout, and the products and collections follow the database —
// a product added in the admin panel has to get its page without the site being built again.
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

// The page is white, like owalalife.com; so is the browser's own frame around it.
export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { meta } = getMessages(lang);

  return {
    title: meta.title,
    description: meta.description,
    alternates: { languages: Object.fromEntries(locales.map((locale) => [locale, localePath(locale)])) },
  };
}

export default async function LocaleLayout({ children, params }: Props & { children: ReactNode }) {
  const { lang } = await params;
  // The middleware only lets the two languages through, but an address that skips it must not get past here.
  if (!isLocale(lang)) notFound();
  const messages = getMessages(lang);

  // Product photos come from the image CDN behind Owala's own shop.
  preconnect("https://cdn.shopify.com");

  return (
    // `data-scroll-behavior` tells Next.js about the smooth scrolling in globals.css: it is switched off while a page changes.
    <html lang={lang} data-scroll-behavior="smooth" className={fontVariables}>
      <body className="flex min-h-dvh flex-col">
        <I18nProvider locale={lang} messages={messages}>
          <CartProvider>
            {/* The first stop of the Tab key; it waits above the top edge until it has focus. */}
            <a
              href="#main"
              className={cn(primaryButton, focusRing, "fixed top-3 left-3 z-40 -translate-y-20 focus-visible:translate-y-0")}
            >
              {messages.nav.skip}
            </a>
            {/* While the shop takes no orders on the site, every page opens with how to order instead. */}
            {!ORDERS_OPEN && (
              <p className="bg-navy px-4 py-2 text-center text-[13px] leading-snug font-bold text-balance text-white sm:text-sm">
                {messages.notice.byCode}
              </p>
            )}
            <SiteHeader locale={lang} />
            {/* The header stays at the top of the screen; a jump to the content has to stop below its 109px. */}
            <main id="main" className="flex-1 scroll-mt-[109px]">
              {children}
            </main>
            <SiteFooter locale={lang} />
            {ORDERS_OPEN && <CartPanel />}
          </CartProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
