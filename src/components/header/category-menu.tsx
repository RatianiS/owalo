"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { followsLink, useDisclosure } from "./disclosure";
import type { MenuCategory, MenuLink } from "./menu";
import { container, focusRing } from "./styles";
import { Thumbnail } from "./thumbnail";

/** The id of the panel — what the button says it controls. */
const PANEL = "category-menu";

type CategoryMenuProps = {
  /** The categories of Owala's menu; each becomes a card of its models. */
  categories: MenuCategory[];
  /** Every colour of everything — where the panel's own button leads. */
  all: MenuLink;
  /** The collections that are not lists of models; they are named beside the cards. */
  asides: MenuLink[];
};

/**
 * The first entry of the main navigation, Owala's "Drinkware +": a button that opens the catalogue as a panel
 * under the header — a card per category, a photo per model — while the page behind it dims.
 * Renders its own list item, which the panel is kept in: after the button, the Tab key goes through the panel.
 */
export function CategoryMenu({ categories, all, asides }: CategoryMenuProps) {
  const { nav } = useI18n().messages;
  const menu = useDisclosure<HTMLLIElement>();

  return (
    <li ref={menu.root}>
      <button
        ref={menu.button}
        type="button"
        aria-expanded={menu.open}
        aria-controls={PANEL}
        onClick={menu.toggle}
        className={cn(
          // A small pill to the eye; the ::after makes it as tall as the row for a fingertip.
          "relative h-8 cursor-pointer rounded-xl px-2.5 text-sm whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:-inset-y-2 xl:px-3 xl:text-base 2xl:px-4",
          focusRing,
          menu.open ? "bg-ink text-white" : "text-ink hover:text-[#606060]",
        )}
      >
        {nav.drinkware} <span aria-hidden>+</span>
      </button>

      {menu.open && (
        // From the header's lower edge to the bottom of the screen: the height the panel may take, and what dims.
        <div className="absolute inset-x-0 top-full h-[calc(100dvh-100%)]">
          <div aria-hidden onClick={menu.close} className="absolute inset-0 animate-fade-in bg-ink/40" />
          {/* White up to the middle and mist from there on: beside the page's column, each half runs on to its edge of the screen. */}
          <div
            id={PANEL}
            onClick={(event) => {
              if (followsLink(event)) menu.close();
            }}
            className="relative max-h-full animate-drop-down overflow-y-auto overscroll-contain border-t border-line bg-linear-to-r from-white from-50% to-mist to-50% text-ink shadow-xl"
          >
            <div className={cn(container, "flex")}>
              <div className="flex w-52 shrink-0 flex-col items-end gap-10 bg-white py-8 pr-4">
                <Link
                  href={all.href}
                  className={cn(
                    "inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-bold whitespace-nowrap text-white transition-opacity hover:opacity-90",
                    focusRing,
                  )}
                >
                  {nav.shopAll}
                </Link>
                <div className="flex flex-col items-end text-lg">
                  <p id={`${PANEL}-name`} className="px-4 py-2 font-bold">
                    {nav.drinkware}
                  </p>
                  <ul className="flex flex-col items-end">
                    {asides.map((link) => (
                      <li key={link.handle}>
                        <Link
                          href={link.href}
                          className={cn("block rounded-md px-4 py-2 hover:bg-mist hover:font-bold", focusRing)}
                        >
                          {link.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <ul
                aria-labelledby={`${PANEL}-name`}
                className="flex min-w-0 flex-1 flex-wrap content-start items-start gap-4 bg-mist p-5"
              >
                {categories.map((category) => (
                  <li key={category.handle} className="rounded-xl bg-white p-4 shadow-sm">
                    <Link
                      href={category.href}
                      aria-label={format(nav.viewCategory, { category: category.name })}
                      className={cn(
                        "flex min-h-10 items-center justify-between gap-4 rounded-md text-lg font-bold whitespace-nowrap hover:text-[#606060]",
                        focusRing,
                      )}
                    >
                      {category.name}
                      <ArrowUpRight aria-hidden className="size-6 shrink-0" />
                    </Link>
                    <ul className="mt-2 flex gap-1">
                      {category.models.map((model) => (
                        <li key={model.handle}>
                          {/* Not fetched ahead: a dozen product pages the moment the menu opens, for the one that is visited. */}
                          <Link
                            href={model.href}
                            prefetch={false}
                            className={cn(
                              "flex w-[76px] flex-col items-center gap-1 rounded-md text-center text-xs hover:underline",
                              focusRing,
                            )}
                          >
                            <Thumbnail image={model.image} size={64} className="size-16" />
                            {model.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
