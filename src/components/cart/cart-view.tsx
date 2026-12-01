"use client";

import { useRef } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { localePath } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { lineKey } from "@/lib/order-types";
import { formatGel } from "@/lib/pricing";
import { CartLine } from "./cart-line";
import { useCart, type CartItem } from "./cart-provider";
import { alertBox, gutter, primaryButton } from "./styles";
import { lineName } from "./texts";

type CartViewProps = {
  /** `lineKey`s of the lines the shop has turned down as out of stock. */
  unavailable: string[];
  onCheckout: () => void;
  /** Called when the visitor follows a link out of the panel. */
  onNavigate: () => void;
};

/** The first view of the panel: what is in the cart, what it costs, and the way on to the order form. */
export function CartView({ unavailable, onCheckout, onNavigate }: CartViewProps) {
  const { locale, messages } = useI18n();
  const cart = useCart();
  const listRef = useRef<HTMLUListElement>(null);

  // Until the saved cart has been read there is nothing to say about it — not even that it is empty.
  if (!cart.ready) return null;

  if (cart.items.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center",
          "sm:flex-1 sm:justify-center",
          gutter,
        )}
      >
        <span className="grid size-16 place-items-center rounded-full bg-fog text-slate">
          <ShoppingBag aria-hidden className="size-7" />
        </span>
        <p className="mt-4 text-lg font-bold">{messages.cart.empty}</p>
        <p className="mt-1 max-w-xs text-sm text-slate">{messages.cart.emptyHint}</p>
        <Link href={localePath(locale, "/")} onClick={onNavigate} className={cn(primaryButton, "mt-6")}>
          {messages.cart.toCatalog}
        </Link>
      </div>
    );
  }

  const isUnavailable = (item: CartItem) => unavailable.includes(lineKey(item.handle, item.sku));
  const soldOut = cart.items.filter(isUnavailable);

  const removeLine = (item: CartItem, index: number) => {
    // The line takes its buttons along with it, so focus first moves on to the remove button of the
    // next line, or of the one before; after the last line the panel puts it on the title.
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("[data-remove]");
    (buttons?.[index + 1] ?? buttons?.[index - 1])?.focus();
    cart.remove(item.handle, item.sku);
  };

  const removeSoldOut = () => soldOut.forEach((item) => cart.remove(item.handle, item.sku));

  return (
    <>
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", gutter)}>
        {soldOut.length > 0 && (
          <div role="alert" id="cart-unavailable" className={cn(alertBox, "mt-4")}>
            <p>{messages.errors.unavailable}</p>
            <ul className="mt-1 list-disc pl-5">
              {soldOut.map((item) => (
                <li key={lineKey(item.handle, item.sku)}>{lineName(item, messages)}</li>
              ))}
            </ul>
          </div>
        )}

        <ul ref={listRef} aria-label={messages.cart.items} className="divide-y divide-line">
          {cart.items.map((item, index) => (
            <CartLine
              key={lineKey(item.handle, item.sku)}
              item={item}
              unavailable={isUnavailable(item)}
              onQuantity={(quantity) => cart.setQuantity(item.handle, item.sku, quantity)}
              onRemove={() => removeLine(item, index)}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </div>

      <footer className={cn("border-t border-line pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]", gutter)}>
        <p className="flex items-baseline justify-between gap-4 font-bold">
          <span className="text-lg">{messages.cart.total}</span>
          <span id="cart-total" className="text-2xl tabular-nums">
            {formatGel(cart.totalGel)}
          </span>
        </p>
        {/* With sold-out lines in the cart an order can only fail again, so the one way on is to drop them. */}
        <button
          type="button"
          onClick={soldOut.length > 0 ? removeSoldOut : onCheckout}
          className={cn(primaryButton, "mt-4 w-full")}
        >
          {soldOut.length > 0 ? messages.cart.removeUnavailable : messages.cart.checkout}
        </button>
      </footer>
    </>
  );
}
