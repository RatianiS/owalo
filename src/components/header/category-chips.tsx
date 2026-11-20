"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import type { MenuLink } from "./menu";
import { NavLink } from "./nav-link";
import { focusRing } from "./styles";

/**
 * The main navigation below `lg`, as on Owala's phone header: the collections as a row of chips that
 * scrolls sideways under the header's first row.
 */
export function CategoryChips({ links }: { links: MenuLink[] }) {
  const { nav } = useI18n().messages;
  const pathname = usePathname();
  const row = useRef<HTMLUListElement>(null);

  // The row is wider than a phone's screen: bring the chip of the page on show into the middle of it.
  useEffect(() => {
    const list = row.current;
    const chip = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2 });
  }, [pathname]);

  return (
    <nav aria-label={nav.main} className="lg:hidden">
      {/* `relative` makes the row what a chip's offsetLeft is measured from. The padding above and below is where a chip's outline goes. */}
      <ul
        ref={row}
        className="relative flex h-12 gap-2 overflow-x-auto px-4 pt-1 pb-2 [scrollbar-width:none] md:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {links.map((link) => (
          <li key={link.handle} className="shrink-0">
            <NavLink
              href={link.href}
              className={cn(
                // 36px to the eye; the ::after around it takes a fingertip on 44px.
                "relative inline-flex h-9 items-center rounded-full bg-mist px-4 text-sm whitespace-nowrap text-ink after:absolute after:inset-x-0 after:-inset-y-1",
                "aria-[current=page]:bg-ink aria-[current=page]:text-white",
                focusRing,
              )}
            >
              {link.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
