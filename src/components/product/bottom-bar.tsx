import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// One button, two places: below `lg` it lives in a bar fixed to the bottom of the screen, as on Owala's
// phone page, and from `lg` up it stands in the column under the price.
const bar = cn(
  "fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur",
  "md:px-8 lg:static lg:z-auto lg:mt-4 lg:border-t-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none",
);

/**
 * While the bar covers the bottom of the screen, the end of the page — the footer, which is the layout's and
 * not this page's to pad — and whatever gets the keyboard focus have to stay clear of it. So the page ends
 * one bar later (the bar's hairline, 12px, the button's 50px and the padding under it), and scrolling to an
 * element stops short of the bar. "not all and (min-width: 64rem)" is everything below `lg`.
 */
const BAR_CLEARANCE = `@media not all and (min-width: 64rem) {
  html { scroll-padding-bottom: 6rem; }
  body { padding-bottom: calc(63px + max(0.75rem, env(safe-area-inset-bottom))); }
}`;

/** The place of a product page's one button, 50px tall: see above. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className={bar}>{children}</div>
      <style>{BAR_CLEARANCE}</style>
    </>
  );
}
