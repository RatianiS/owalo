"use client";

import { Check } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { formatGel } from "@/lib/pricing";
import { gutter, primaryButton } from "./styles";
import type { Confirmation } from "./use-checkout";

type OrderSuccessProps = {
  confirmation: Confirmation;
  onDone: () => void;
};

/** The last view of the panel: the order as the shop stored it. */
export function OrderSuccess({ confirmation, onDone }: OrderSuccessProps) {
  const { messages } = useI18n();
  const { orderNumber, totalGel } = confirmation;
  const labels = messages.success;
  const [lead, tail] = format(labels.number, { number: orderNumber }).split(orderNumber);

  return (
    <>
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain py-5", gutter)}>
        <div className="rounded-xl bg-fog p-4">
          <p className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <Check aria-hidden className="size-5" />
            </span>
            <span id="order-number" className="text-lg leading-snug font-bold">
              {lead}
              {/* Kept in one piece: a number broken at its hyphen is hard to read out and to copy. */}
              <span className="whitespace-nowrap">{orderNumber}</span>
              {tail}
            </span>
          </p>
          {/* The shop's own sum: it prices every order anew, whatever the cart showed. */}
          <p className="mt-3 flex items-baseline justify-between gap-4 border-t border-line pt-3 font-bold">
            <span>{messages.cart.total}</span>
            <span id="order-total" className="text-lg tabular-nums">
              {formatGel(totalGel)}
            </span>
          </p>
        </div>
        <p className="mt-4 text-sm text-slate">{labels.text}</p>
      </div>

      <footer className={cn("border-t border-line pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]", gutter)}>
        <button type="button" onClick={onDone} className={cn(primaryButton, "w-full")}>
          {labels.done}
        </button>
      </footer>
    </>
  );
}
