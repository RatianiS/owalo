import Link from "next/link";
import { DrinkBadges } from "@/components/drink-badge";
import { format, localePath, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { colorCount, optionValueText, tagline } from "@/i18n/options";
import { productPath, type ProductSummary } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { formatGel } from "@/lib/pricing";
import { Photo } from "./photo";
import { focusRing } from "./styles";

type ModelTileProps = {
  model: ProductSummary;
  locale: Locale;
  messages: Messages;
  /** The tile's place in the outline of its page. */
  heading: "h2" | "h3";
  /** Among what a visitor sees first. */
  eager?: boolean;
};

/**
 * A model on a category page, as on Owala's: its photo on a grey field and its
 * name — and, what Owala leaves to the product page, its sizes in millilitres
 * and what it costs.
 */
export function ModelTile({ model, locale, messages, heading: Heading, eager = false }: ModelTileProps) {
  const line = tagline(model.handle, messages);
  const price = formatGel(model.fromGel);

  return (
    <Link
      href={localePath(locale, productPath(model.handle))}
      className={cn("group flex h-full flex-col items-center bg-fog px-[30px] py-10 text-center md:py-[60px]", focusRing)}
    >
      <Photo
        path={model.image}
        size={270}
        eager={eager}
        className="w-[270px] max-w-full transition-transform duration-[250ms] group-hover:-translate-y-[7.5px]"
      />
      <Heading className="mt-4 text-2xl leading-[1.2] font-bold text-graphite">{model.title}</Heading>
      {line && <p className="mt-1.5 text-sm text-slate">{line}</p>}
      <DrinkBadges kinds={model.drinks} messages={messages} className="mt-3" />
      {model.sizes.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
          {model.sizes.map((size) => (
            <li key={size} className="rounded-full bg-white px-2.5 py-1 text-xs whitespace-nowrap">
              {optionValueText(size, messages)}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-graphite">
        <span className="font-bold tabular-nums">{model.onePrice ? price : format(messages.price.from, { price })}</span>
        {" · "}
        {colorCount(model.colors, messages)}
      </p>
    </Link>
  );
}
