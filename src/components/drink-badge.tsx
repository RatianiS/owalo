import { Coffee, Snowflake } from "lucide-react";
import type { Messages } from "@/i18n/messages";
import type { Drinks } from "@/lib/catalog";
import { cn } from "@/lib/cn";

/** The two marks: a snowflake in cool blue for cold drinks, a cup in warm orange for hot and cold ones. */
const looks = {
  cold: { icon: Snowflake, className: "bg-sky-100 text-sky-900" },
  hotCold: { icon: Coffee, className: "bg-orange-100 text-orange-900" },
} as const;

type DrinkBadgeProps = {
  kind: Drinks;
  messages: Messages;
  /** The few-word form, for cards with little room. */
  short?: boolean;
  className?: string;
};

/** Says at a glance what a model is for: cold drinks only, or hot ones as well. */
export function DrinkBadge({ kind, messages, short = false, className }: DrinkBadgeProps) {
  const { icon: Icon, className: look } = looks[kind];
  const { drinks } = messages;
  const full = drinks[kind];

  return (
    <span
      // The short form alone would not say what is cold; the full sentence is there for those who ask.
      title={short ? full : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-4 font-bold whitespace-nowrap",
        look,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {short ? (
        <>
          <span aria-hidden>{kind === "cold" ? drinks.coldShort : drinks.hotColdShort}</span>
          <span className="sr-only">{full}</span>
        </>
      ) : (
        full
      )}
    </span>
  );
}

/** The marks of a model that is for both kinds side by side — or its one mark. */
export function DrinkBadges({ kinds, messages, short, className }: Omit<DrinkBadgeProps, "kind"> & { kinds: Drinks[] }) {
  return (
    <span className={cn("flex flex-wrap justify-center gap-1.5", className)}>
      {kinds.map((kind) => (
        <DrinkBadge key={kind} kind={kind} messages={messages} short={short} />
      ))}
    </span>
  );
}
