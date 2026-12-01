import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, defaultLocale, isLocale, localePath } from "@/i18n/config";

/**
 * Every page of the shop lives under a language prefix (/ka/…, /en/…). A request without one is sent to the
 * same path in the language the visitor chose before — Georgian when they have not chosen yet.
 *
 * The admin panel is the exception: it speaks Georgian only and lives at /admin, without a prefix. Who may
 * see it is not decided here — every admin page and action checks the session itself (`src/lib/admin/auth.ts`).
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
  // Everything except the API, the admin panel, Next.js' own files and files with an extension (icon.svg, robots.txt…).
  matcher: ["/((?!api/|admin(?:/|$)|_next/|.*\\.[^/]+$).*)"],
};
