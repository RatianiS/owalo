"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { container, focusRing, primaryButton } from "@/components/header/styles";
import { useI18n } from "@/components/i18n-provider";
import { localePath } from "@/i18n/config";
import { cn } from "@/lib/cn";

// A "not found" page is given no params, so the language comes from the layout's provider.
export default function NotFound() {
  const { locale, messages } = useI18n();
  const { notFound } = messages;
  // A product that has left the catalogue gets its own words.
  const isProduct = usePathname().startsWith(localePath(locale, "/products/"));

  return (
    <div className={cn(container, "flex flex-col items-center py-20 text-center md:py-28")}>
      {/* Decoration only: the heading below says what happened. */}
      <p aria-hidden className="text-7xl leading-none font-extrabold text-line tabular-nums md:text-8xl">
        404
      </p>
      <h1 className="mt-6 text-3xl font-bold text-balance md:text-4xl">
        {isProduct ? notFound.productTitle : notFound.title}
      </h1>
      <p className="mt-3 max-w-md text-slate">{isProduct ? notFound.productText : notFound.text}</p>
      <Link href={localePath(locale)} className={cn(primaryButton, focusRing, "mt-8")}>
        {notFound.back}
      </Link>
    </div>
  );
}
