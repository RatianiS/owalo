import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, defaultLocale, isLocale, localePath } from "@/i18n/config";

/**
 * Every page lives under a language prefix (/ka/…, /en/…). A request without
 * one is sent to the same path in the language the visitor chose before —
 * Georgian when they have not chosen yet.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isLocale(pathname.split("/")[1])) return NextResponse.next();

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const url = request.nextUrl.clone();
  url.pathname = localePath(isLocale(saved) ? saved : defaultLocale, pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the API, Next.js' own files and files with an extension (icon.svg, robots.txt…).
  matcher: ["/((?!api/|_next/|.*\\.[^/]+$).*)"],
};
