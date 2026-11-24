"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, ChevronDown, Hourglass, LayoutGrid, Menu, Star, X, type LucideIcon } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { LanguageSwitch } from "@/components/language-switch";
import { format, localePath } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { followsLink, useOpenOnPage } from "./disclosure";
import type { MenuCategory, MenuLink } from "./menu";
import { SearchForm } from "./search-form";
import { focusRing, iconButton } from "./styles";
import { Thumbnail } from "./thumbnail";
import { Wordmark } from "./wordmark";

/** The id of the dialog — what the button says it controls. */
const DIALOG = "phone-menu";

// A row of the menu: a square for a picture, a name, and an arrow or a chevron at its end.
const row = "flex min-h-[60px] items-center gap-4 rounded-md py-2 pr-2 text-lg font-bold";
const tile = "grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-fog";

type PhoneMenuProps = {
  /** The categories of Owala's menu; each row unfolds to its models. */
  categories: MenuCategory[];
  /** What sells best: models of several categories. */
  bestSellers: MenuLink;
  /** The two collections that are lists of colours rather than of models. */
  lastChance: MenuLink;
  all: MenuLink;
};

/**
 * The menu below `lg`, as on Owala's phone header: a button with three lines that opens the whole catalogue
 * as a full-screen dialog — search, a row per category that unfolds to its models, and the language switch.
 */
export function PhoneMenu({ categories, bestSellers, lastChance, all }: PhoneMenuProps) {
  const { locale, messages } = useI18n();
  const { nav } = messages;
  const [open, setOpen] = useOpenOnPage();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // The state says whether the menu shows and the dialog follows; Escape, which closes it natively, reports
  // back through onClose. An opened menu starts from its close button, the way out for a keyboard.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      closeButton.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={nav.menu}
        aria-haspopup="dialog"
        aria-controls={DIALOG}
        onClick={(event) => {
          // Safari leaves a clicked button unfocused; focused, it is where the dialog puts focus back on closing.
          event.currentTarget.focus();
          setOpen(true);
        }}
        className={cn(iconButton, focusRing, "hover:bg-mist lg:hidden")}
      >
        <Menu aria-hidden className="size-6" />
      </button>

      <dialog
        ref={dialog}
        id={DIALOG}
        aria-label={nav.menu}
        onClose={(event) => {
          // The browser reports a closing a moment after the fact; by then the menu may be open again.
          if (!event.currentTarget.open) setOpen(false);
        }}
        onClick={(event) => {
          if (followsLink(event)) setOpen(false);
        }}
        className="h-dvh max-h-none w-full max-w-none overflow-hidden bg-white text-ink backdrop:bg-ink/40 open:animate-slide-in-right"
      >
        {/* Built only while it shows: a menu opened again starts folded, and its photos are fetched when first wanted. */}
        {open && (
          <div className="flex h-full flex-col">
            <div className="flex h-[60px] shrink-0 items-center justify-between gap-2 px-4 md:px-8">
              <Link href={localePath(locale)} aria-label={nav.home} className={cn("rounded-md", focusRing)}>
                <Wordmark className="text-2xl" />
              </Link>
              <button
                ref={closeButton}
                type="button"
                aria-label={nav.closeMenu}
                onClick={() => setOpen(false)}
                className={cn(iconButton, focusRing, "bg-mist hover:bg-line")}
              >
                <X aria-hidden className="size-6" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-6 md:px-8">
              <SearchForm locale={locale} messages={messages} />

              <ul className="mt-4 divide-y divide-line border-b border-line">
                {categories.map((category) => (
                  <li key={category.handle}>
                    {/* Sharing a name, the rows are an accordion: unfolding one folds the other. */}
                    <details name={DIALOG} className="group">
                      <summary className={cn(row, focusRing, "cursor-pointer [&::-webkit-details-marker]:hidden")}>
                        <span className={tile}>
                          {category.models.length > 0 && (
                            <Thumbnail image={category.models[0].image} size={44} className="size-full" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">{category.name}</span>
                        <ChevronDown aria-hidden className="size-6 shrink-0 transition-transform group-open:rotate-180" />
                      </summary>
                      <ul className="flex flex-wrap gap-x-1 gap-y-3 pt-1">
                        {category.models.map((model) => (
                          <li key={model.handle}>
                            {/* Not fetched ahead: every product page of a category at once, for the one that is visited. */}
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
                      <Link
                        href={category.href}
                        className={cn(
                          "mt-1 mb-2 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold hover:underline",
                          focusRing,
                        )}
                      >
                        {format(nav.viewCategory, { category: category.name })}
                        <ArrowRight aria-hidden className="size-4 shrink-0" />
                      </Link>
                    </details>
                  </li>
                ))}
                <CollectionRow link={bestSellers} icon={Star} />
                <CollectionRow link={lastChance} icon={Hourglass} />
                <CollectionRow link={all} icon={LayoutGrid} />
              </ul>
            </div>

            <div className="flex shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-8">
              <LanguageSwitch />
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

/** A collection that has no models to unfold to: its row is simply the link to it. */
function CollectionRow({ link, icon: Icon }: { link: MenuLink; icon: LucideIcon }) {
  return (
    <li>
      <Link href={link.href} className={cn(row, focusRing)}>
        <span className={tile}>
          <Icon aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">{link.name}</span>
        <ArrowRight aria-hidden className="size-6 shrink-0" />
      </Link>
    </li>
  );
}
