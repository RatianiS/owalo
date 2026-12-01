"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { useI18n } from "@/components/i18n-provider";
import { CodeButton } from "@/components/product/code-button";
import { format, localePath } from "@/i18n/config";
import { millilitres, optionValueLabel, optionValueText } from "@/i18n/options";
import { productPath, type ShopItem } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ORDERS_OPEN } from "@/lib/shop";
import { Price } from "../price";
import { Photo } from "./photo";
import { focusRing } from "./styles";

/** The width the photo is asked for from the image CDN, in px; a card shows it smaller. */
const PHOTO = 400;

/** A card of Owala's product grid. */
const card = "rounded-2xl border border-gray-100 bg-white p-4 shadow-xs transition-shadow duration-300 hover:shadow-md";

/** The pill on a card: 50px high, and its text may break in two where a card is narrow. */
const button =
  "mt-4 inline-flex min-h-[50px] w-full items-center justify-center rounded-full px-3 py-1 text-center text-sm leading-[18px] font-bold";

/**
 * The same pill for a product's code. It has less air at its sides and smaller letters below `sm`, so that
 * the code and the icon share one line on a phone's card; a long code breaks after its label, beside the icon.
 */
const codeButton =
  "mt-4 inline-flex min-h-[50px] w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-center text-[13px] leading-[18px] font-bold sm:gap-2 sm:px-3 sm:text-sm";

type ProductCardProps = {
  item: ShopItem;
  /** The options — beyond colour and size — the item's model offers a choice of. The card says which it has. */
  choices: string[];
  /** The card's place in the outline of its page. */
  heading: "h2" | "h3";
  /** In the first row: the photo loads without waiting to be scrolled to. */
  eager: boolean;
};

/**
 * One colour of one model in one size, as in Owala's "Shop All" — with the short way into the cart or, while
 * the shop takes no orders on the site, with its code to copy.
 */
export function ProductCard({ item, choices, heading: Heading, eager }: ProductCardProps) {
  const { locale, messages } = useI18n();
  const cart = useCart();

  // The page of the model, opened with exactly this variant.
  const href = localePath(locale, productPath(item.handle, item.options));
  const extras = choices.flatMap((name) => (item.options[name] ? optionValueLabel(item.options[name], messages) : []));
  // A size is given in millilitres where it is what the thing holds; a spare part's names the bottle it fits.
  const volume = item.oz !== null;
  const details = [item.size && volume && millilitres(item.size, messages), ...extras].filter(Boolean).join(" · ");
  // "FreeSip® 24oz · 710 მლ, Denim": all that tells this card from its neighbours, for those who cannot see it.
  const model = [item.title, item.size && optionValueText(item.size, messages, volume)].filter(Boolean).join(" ");
  const name = [model, ...extras, item.color].filter(Boolean).join(", ");

  return (
    <article className={cn(card, "group relative flex h-full flex-col justify-between")}>
      <div>
        {/* The name below leads to the same page, so the Tab key only stops there. */}
        <Link
          href={href}
          // Every card has an address of its own; fetching them all ahead would be wasted.
          prefetch={false}
          tabIndex={-1}
          aria-label={format(messages.shop.viewItem, { item: name })}
          className="block"
        >
          <Photo
            path={item.image}
            size={PHOTO}
            eager={eager}
            className={cn(
              "w-full transition-transform duration-300 group-hover:scale-105",
              !item.available && "opacity-50",
            )}
          />
        </Link>
        {item.lastChance && (
          <p className="pointer-events-none absolute top-3 left-3 rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white">
            {messages.stock.lastChance}
          </p>
        )}

        <Heading className="mt-2 text-base font-bold text-graphite md:text-lg">
          <Link href={href} prefetch={false} data-card-link className={cn("rounded-sm", focusRing)}>
            {item.title}
            {item.size && <span className="text-sm font-normal text-slate md:text-base"> {item.size}</span>}
          </Link>
        </Heading>
        {details && <p className="text-sm text-slate">{details}</p>}
        <p className="mt-1 text-graphite">
          <Price gel={item.gel} wasGel={item.wasGel} discount={item.discount} messages={messages} />
        </p>
        {item.color && (
          <p className="mt-2 flex items-center gap-2 text-sm text-slate">
            {/* A colour Owala gives no tint for goes without the dot. */}
            {item.hex && (
              <span
                aria-hidden
                className="size-6 shrink-0 rounded-full border-2 border-ink"
                style={{ backgroundColor: item.hex }}
              />
            )}
            {item.color}
          </p>
        )}
      </div>

      {!item.available ? (
        <button type="button" disabled className={cn(button, "bg-haze text-slate")}>
          {messages.stock.soldOut}
        </button>
      ) : !ORDERS_OPEN ? (
        // No cart for now: the card offers the code a visitor sends the shop instead.
        <CodeButton
          sku={item.sku}
          className={cn(codeButton, "bg-graphite text-white transition-opacity hover:opacity-90", focusRing)}
        />
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={format(messages.shop.addItem, { item: name })}
          onClick={(event) => {
            // Safari leaves a clicked button unfocused; focused, it is where the cart puts focus back on closing.
            event.currentTarget.focus();
            cart.add({
              handle: item.handle,
              sku: item.sku,
              title: item.title,
              options: item.options,
              image: item.image,
              gel: item.gel,
            });
            cart.open();
          }}
          className={cn(button, "cursor-pointer bg-graphite text-white transition-opacity hover:opacity-90", focusRing)}
        >
          {messages.shop.addToCart}
        </button>
      )}
    </article>
  );
}
