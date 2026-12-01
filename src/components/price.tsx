import type { Messages } from "@/i18n/messages";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { formatGel } from "@/lib/pricing";

type PriceProps = {
  /** What is paid, in lari. */
  gel: number;
  /** With a discount: the price it replaces — shown crossed out — and the discount in per cent. */
  wasGel?: number;
  discount?: number;
  /** The price is the lowest of several: "185 ₾-დან". */
  from?: boolean;
  messages: Pick<Messages, "price">;
  /** The size and weight of the price; the crossed-out one beside it is always a step quieter. */
  className?: string;
};

/**
 * A price in lari. With a discount it reads as three things in a row: the old price crossed out, the new
 * one in the shop's red, and how much is taken off. What the eye tells apart by the line through a number,
 * a screen reader is told in words.
 */
export function Price({ gel, wasGel, discount, from = false, messages, className }: PriceProps) {
  const { price } = messages;
  const now = from ? format(price.from, { price: formatGel(gel) }) : formatGel(gel);

  if (wasGel === undefined) return <span className={cn("tabular-nums", className)}>{now}</span>;

  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 tabular-nums", className)}>
      <del className="text-[0.8em] font-normal text-slate line-through">
        <span className="sr-only">{price.was} </span>
        {formatGel(wasGel)}
      </del>
      <ins className="text-crimson no-underline">
        <span className="sr-only">{price.now} </span>
        {now}
      </ins>
      {discount !== undefined && <Discount percent={discount} />}
    </span>
  );
}

/** How much is taken off, as the small red mark beside a price or over a photo: "−15%". */
export function Discount({ percent, className }: { percent: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-crimson px-2 py-0.5 text-xs leading-4 font-bold whitespace-nowrap text-white tabular-nums",
        className,
      )}
    >
      −{percent}%
    </span>
  );
}
