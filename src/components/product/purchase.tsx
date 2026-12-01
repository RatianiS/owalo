"use client";

import { useState } from "react";
import { Minus, Plus, type LucideIcon } from "lucide-react";
import { variantGel, type Product, type Variant } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ORDER_LIMITS } from "@/lib/order-types";
import { useCart } from "../cart/cart-provider";
import { useI18n } from "../i18n-provider";
import { Price } from "../price";
import { BottomBar } from "./bottom-bar";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/**
 * The end of the buy box while the shop takes orders on the site: the price, how many pieces, and the button
 * that puts them in the cart. While it takes none, `ProductCode` stands here instead.
 */
export function Purchase({ product, variant }: { product: Product; variant: Variant }) {
  const { messages } = useI18n();
  const cart = useCart();
  const [quantity, setQuantity] = useState(1);

  return (
    <>
      <div className="mt-6 flex items-center justify-between">
        {/* Said aloud when another size or material changes it. */}
        <p aria-live="polite" className="text-2xl font-bold text-graphite">
          <Price gel={variant.gel} wasGel={variant.wasGel} discount={variant.discount} messages={messages} />
        </p>
        <div
          role="group"
          aria-label={messages.product.quantity}
          className="inline-flex h-10 items-center rounded-full border border-ink"
        >
          <Step icon={Minus} label={messages.product.decrease} to={quantity - 1} onChange={setQuantity} />
          {/* An <output> is a live region: a screen reader says the new number once it changes. */}
          <output className="min-w-6 text-center tabular-nums">{quantity}</output>
          <Step icon={Plus} label={messages.product.increase} to={quantity + 1} onChange={setQuantity} />
        </div>
      </div>

      <BottomBar>
        <button
          type="button"
          disabled={!variant.available}
          aria-haspopup="dialog"
          aria-controls="cart-panel"
          onClick={(event) => {
            // Safari leaves a clicked button unfocused; focused, it is where the cart panel puts focus back on closing.
            event.currentTarget.focus();
            cart.add(
              {
                handle: product.handle,
                sku: variant.sku,
                title: product.title,
                options: variant.options,
                image: variant.image,
                gel: variantGel(variant),
              },
              quantity,
            );
            cart.open();
          }}
          // As on Owala, the button wears the tint of the colour it adds; one without a tint keeps the site's ink.
          style={variant.available ? { backgroundColor: variant.button, color: variant.buttonText } : undefined}
          className={cn(
            "h-[50px] w-full rounded-full px-8 text-base font-bold transition-colors duration-300",
            variant.available ? "cursor-pointer bg-ink text-white hover:opacity-90" : "bg-haze text-slate",
            focusRing,
          )}
        >
          {variant.available ? messages.product.addToCart : messages.stock.soldOut}
        </button>
      </BottomBar>

      <div aria-live="polite">
        {!variant.available && <p className="mt-3 text-sm text-slate">{messages.product.soldOutNote}</p>}
      </div>
      <p className="mt-3 text-sm text-slate">
        {messages.product.sku}: {variant.sku}
      </p>
    </>
  );
}

type StepProps = {
  icon: LucideIcon;
  label: string;
  /** The quantity this button leads to. */
  to: number;
  onChange: (quantity: number) => void;
};

function Step({ icon: Icon, label, to, onChange }: StepProps) {
  const possible = to >= 1 && to <= ORDER_LIMITS.maxQuantity;

  return (
    <button
      type="button"
      aria-label={label}
      // At either end the button is only marked as disabled: a really disabled one would drop the keyboard focus.
      aria-disabled={!possible}
      onClick={() => {
        if (possible) onChange(to);
      }}
      className={cn(
        "grid size-10 cursor-pointer place-items-center rounded-full transition-colors hover:bg-ink/[0.06]",
        "aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent",
        focusRing,
      )}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
