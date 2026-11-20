export const locales = ["ka", "en"] as const;
export type Locale = (typeof locales)[number];

/** Georgian is the shop's first language; visitors land on it unless they chose English before. */
export const defaultLocale: Locale = "ka";

/** Remembers the visitor's choice between visits. */
export const LOCALE_COOKIE = "lang";

export function isLocale(value: string | undefined | null): value is Locale {
  return locales.includes(value as Locale);
}

/** Prefixes a site path with the locale: ("en", "/products/freesip") → "/en/products/freesip". */
export function localePath(locale: Locale, path = "/"): string {
  return `/${locale}${path === "/" ? "" : path}`;
}

/** The same page in another language. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const [, first, ...rest] = pathname.split("/");
  const tail = isLocale(first) ? rest : [first, ...rest].filter(Boolean);
  return `/${[to, ...tail].join("/")}`.replace(/\/$/, "") || `/${to}`;
}

/** Fills `{name}` placeholders: format("{count} ფერი", { count: 3 }) → "3 ფერი". */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}
