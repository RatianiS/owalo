import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { card } from "./styles";

type StatProps = {
  icon: LucideIcon;
  /** The two colours of the icon's disc. They are decoration: the label says what the number is. */
  tone: string;
  label: string;
  value: string;
  detail: string;
  /** The colour of the number itself, where it says something: a loss in the shop's red. */
  valueTone?: string;
};

/** One headline number: what it is, the number, and a line that puts it in proportion. A cell of a `<dl>`. */
export function Stat({ icon: Icon, tone, label, value, detail, valueTone }: StatProps) {
  return (
    <div className={cn(card, "p-4 sm:p-5")}>
      <span className={cn("grid size-9 place-items-center rounded-full", tone)}>
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <dt className="mt-3 text-sm text-slate">{label}</dt>
      {/* The digits keep their own widths: a number this large looks loose in columns' figures. */}
      <dd className={cn("mt-0.5 text-2xl leading-tight font-bold sm:text-[28px]", valueTone)}>{value}</dd>
      <dd className="mt-1 text-xs text-slate">{detail}</dd>
    </div>
  );
}
