"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { format, localePath } from "@/i18n/config";
import { selectionText } from "@/i18n/options";
import { COLOR, productPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { imageSrcSet, imageUrl } from "@/lib/images";
import { lineKey } from "@/lib/order-types";
import { formatGel } from "@/lib/pricing";
import type { CartItem } from "./cart-provider";
import { QuantityStepper } from "./quantity-stepper";
import { focusRing } from "./styles";
import { lineName } from "./texts";

/** The side of the square the photo is shown in, in px. */
const PHOTO = 80;

type CartLineProps = {
  item: CartItem;
  /** The shop has turned this line down as out of stock: all that is left to do with it is to remove it. */
  unavailable: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  /** Called when the visitor follows a link to the product page. */
  onNavigate: () => void;
};

export function CartLine({ item, unavailable, onQuantity, onRemove, onNavigate }: CartLineProps) {
  const { locale, messages } = useI18n();
  const name = lineName(item, messages);
  const details = selectionText(item.options, messages);
  const removeLabel = format(messages.cart.removeItem, { item: name });
  const href = localePath(locale, productPath(item.handle, item.options));

  return (
    <li
      data-line={lineKey(item.handle, item.sku)}
      data-unavailable={unavailable || undefined}
      className="relative flex gap-4 py-5"
    >
      {/* The photo leads where the title does, for a fingertip; the keyboard and screen readers have the title. */}
      <Link href={href} onClick={onNavigate} tabIndex={-1} aria-hidden className="shrink-0 self-start">
        <img
          src={imageUrl(item.image, PHOTO, { still: true })}
          srcSet={imageSrcSet(item.image, PHOTO, { still: true })}
          alt=""
          width={PHOTO}
          height={PHOTO}
          loading="lazy"
          decoding="async"
          className={cn("size-20 rounded-lg bg-fog object-contain", unavailable && "opacity-50 grayscale")}
        />
      </Link>

      <div className="min-w-0 flex-1">
        {/* Only the title makes room for the bin; the lines under it run the full width. */}
        <p className={cn("leading-snug font-bold", !unavailable && "pr-9")}>
          <Link
            href={href}
            onClick={onNavigate}
            className={cn("rounded-sm underline-offset-4 hover:underline", focusRing)}
          >
            {item.title}
          </Link>
        </p>
        {!unavailable && (
          <button
            type="button"
            data-remove
            onClick={onRemove}
            aria-label={removeLabel}
            className={cn(
              // In the corner of the line, as at owalalife.com: level with the title, and as far out as puts
              // the bin itself above the sum.
              "absolute top-3 -right-3 grid size-10 cursor-pointer place-items-center rounded-full text-slate",
              "transition-colors hover:bg-mist hover:text-ink",
              focusRing,
            )}
          >
            <Trash2 aria-hidden className="size-[18px]" />
          </button>
        )}
        <p className="text-sm text-slate">{item.options[COLOR]}</p>
        {details && <p className="text-sm text-pretty text-slate">{details}</p>}

        {unavailable ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="rounded-full bg-rose-50 px-3 py-1 text-sm font-bold text-rose-700">{messages.stock.soldOut}</p>
            <button
              type="button"
              data-remove
              onClick={onRemove}
              aria-label={removeLabel}
              className={cn(
                "h-10 cursor-pointer rounded-full border border-ink px-4 text-sm font-bold transition-colors hover:bg-mist",
                focusRing,
              )}
            >
              {messages.cart.remove}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-graphite tabular-nums">
              <span className="sr-only">{messages.cart.unitPrice}: </span>
              {formatGel(item.gel)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <QuantityStepper
                label={format(messages.cart.quantityOf, { item: name })}
                value={item.quantity}
                onChange={onQuantity}
              />
              <p className="font-bold tabular-nums">
                <span className="sr-only">{messages.cart.lineTotal}: </span>
                {formatGel(item.gel * item.quantity)}
              </p>
            </div>
          </>
        )}
      </div>
    </li>
  );
}
