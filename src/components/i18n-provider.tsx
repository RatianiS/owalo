"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";

type I18n = { locale: Locale; messages: Messages };

const I18nContext = createContext<I18n | null>(null);

/** Hands the page's language and texts to client components. */
export function I18nProvider({ locale, messages, children }: I18n & { children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, messages }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n must be used inside <I18nProvider>");
  return i18n;
}
