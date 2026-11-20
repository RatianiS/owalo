"use client";

import { Minus, Plus, type LucideIcon } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { ORDER_LIMITS } from "@/lib/order-types";
import { focusRing } from "./styles";

type QuantityStepperProps = {
  /** What is being counted — the accessible name of the control. */
  label: string;
  value: number;
  onChange: (value: number) => void;
};

/** − 2 + for the pieces of a cart line, from one to the most a single order takes. */
export function QuantityStepper({ label, value, onChange }: QuantityStepperProps) {
  const { messages } = useI18n();

  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-full border border-ink">
      <StepButton icon={Minus} label={messages.cart.decrease} to={value - 1} onChange={onChange} />
      {/* An <output> is a live region: a screen reader says the new number once it changes. */}
      <output className="min-w-7 text-center text-sm font-bold tabular-nums">{value}</output>
      <StepButton icon={Plus} label={messages.cart.increase} to={value + 1} onChange={onChange} />
    </div>
  );
}

type StepButtonProps = {
  icon: LucideIcon;
  label: string;
  /** The quantity this button leads to. */
  to: number;
  onChange: (value: number) => void;
};

function StepButton({ icon: Icon, label, to, onChange }: StepButtonProps) {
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
        // 36px to the eye; the ::after around it takes a fingertip on 40px.
        "relative grid size-9 cursor-pointer place-items-center rounded-full transition-colors after:absolute after:-inset-0.5",
        "hover:bg-mist aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent",
        focusRing,
      )}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
