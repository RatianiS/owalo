import Link from "next/link";
import { getCatalog } from "@/data/catalog";
import { localePath, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { categoryName } from "@/i18n/options";
import { ALL, BEST_SELLERS, LAST_CHANCE, collectionPath, productPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ORDERS_OPEN } from "@/lib/shop";
import { CartButton } from "./cart/cart-button";
import { CategoryChips } from "./header/category-chips";
import { CategoryMenu } from "./header/category-menu";
import type { MenuCategory, MenuLink } from "./header/menu";
import { NavLink } from "./header/nav-link";
import { PhoneMenu } from "./header/phone-menu";
import { PhoneSearch } from "./header/phone-search";
import { SearchForm } from "./header/search-form";
import { container, focusRing } from "./header/styles";
import { Wordmark } from "./header/wordmark";
import { LanguageSwitch } from "./language-switch";

/** Owala's collection of limited runs; the category menu names it beside its cards. */
const SPECIAL_EDITION = "special-edition";

/**
 * The header of owalalife.com, with the shop's own name on it. From `lg` up, two rows: name, search,
 * language and cart, then the main navigation, which starts with the category menu. Below `lg`, as on
 * Owala's phone header: name, menu, search and cart, then the navigation as a row of chips. The cart is
 * there while the shop takes orders on the site (`ORDERS_OPEN`).
 *
 * It is 109px tall at every width — 60 + 48 and a hairline —, which the layout's `scroll-mt` relies on.
 */
export async function SiteHeader({ locale }: { locale: Locale }) {
  const messages = getMessages(locale);
  const { nav } = messages;
  const { categories, categoryModels, collectionHandles, getCategory } = await getCatalog();

  const collection = (handle: string): MenuLink => ({
    handle,
    name: categoryName(handle, messages, getCategory(handle)?.title),
    href: localePath(locale, collectionPath(handle)),
  });
  // The navigation in Owala's order: the categories of its menu, then "last chance" and "all products".
  const links = collectionHandles.map(collection);
  // The catalogue itself stays on the server; the menus get the names, addresses and photos they show.
  const menu: MenuCategory[] = categories.map((category) => ({
    ...collection(category.handle),
    models: categoryModels(category).map((model) => ({
      handle: model.handle,
      title: model.title,
      href: localePath(locale, productPath(model.handle)),
      image: model.image,
    })),
  }));
  const lastChance = collection(LAST_CHANCE);
  const bestSellers = collection(BEST_SELLERS);
  const all = collection(ALL);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className={cn(container, "flex h-[60px] items-center justify-between gap-2 lg:gap-8")}>
        {/* From `lg` up the two sides share what the search field leaves, which keeps the field in the middle. */}
        <div className="flex lg:flex-1">
          <Link href={localePath(locale)} aria-label={nav.home} className={cn("rounded-md", focusRing)}>
            <Wordmark className="text-2xl lg:text-[28px]" />
          </Link>
        </div>
        <div className="hidden lg:block">
          <SearchForm locale={locale} messages={messages} className="w-[22rem]" />
        </div>
        <div className="flex items-center gap-1 lg:flex-1 lg:justify-end lg:gap-4">
          <div className="hidden lg:block">
            <LanguageSwitch />
          </div>
          <PhoneMenu categories={menu} bestSellers={bestSellers} lastChance={lastChance} all={all} />
          <PhoneSearch />
          {ORDERS_OPEN && <CartButton />}
        </div>
      </div>

      <nav aria-label={nav.main} className="hidden lg:block">
        {/* Nine entries: below `2xl` they stand closer, and at `lg` a size smaller, so that the row holds them all. */}
        <ul className={cn(container, "flex h-12 items-center justify-center xl:gap-1")}>
          <CategoryMenu
            categories={menu}
            all={all}
            // Beside the cards, as in Owala's menu: what sells best, the special editions, and what is leaving.
            asides={[bestSellers, ...links.filter(({ handle }) => handle === SPECIAL_EDITION || handle === LAST_CHANCE)]}
          />
          {links.map((link) => (
            <li key={link.handle}>
              <NavLink
                href={link.href}
                className={cn(
                  "block rounded-xl px-1.5 py-3 text-sm whitespace-nowrap text-ink transition-colors hover:text-[#606060] xl:px-3 xl:text-base 2xl:px-4",
                  focusRing,
                  // "All products" stands out the way Owala's own closing entries do; the others only when on show.
                  link.handle === ALL ? "font-extrabold" : "aria-[current=page]:font-bold",
                )}
              >
                {link.name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <CategoryChips links={links} />
    </header>
  );
}
