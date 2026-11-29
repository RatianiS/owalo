import Link from "next/link";
import { DrinkBadges } from "@/components/drink-badge";
import { taglineOf } from "@/data/content";
import { localePath, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { colorCount, optionValueText } from "@/i18n/options";
import { productPath, type ProductSummary } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { Discount, Price } from "../price";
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
 * name — and, what Owala leaves to the product page, what it comes in and what
 * it costs: the sizes of drinkware in millilitres too, the sizes of a spare part
 * as the bottles it fits.
 *
 * For server pages only: the line under the name is read from the shop's texts.
 */
export function ModelTile({ model, locale, messages, heading: Heading, eager = false }: ModelTileProps) {
  const line = taglineOf(model.handle, locale);

  return (
    <Link
      href={localePath(locale, productPath(model.handle))}
      className={cn("group flex h-full flex-col items-center bg-fog px-[30px] py-10 text-center md:py-[60px]", focusRing)}
    >
      <Photo
        path={model.image}
        size={270}
        eager={eager}
        className={cn(
          "w-[270px] max-w-full transition-transform duration-[250ms] group-hover:-translate-y-[7.5px]",
          model.soldOut && "opacity-60",
        )}
      />
      <Heading className="mt-4 text-2xl leading-[1.2] font-bold text-graphite">{model.title}</Heading>
      {line && <p className="mt-1.5 text-sm text-balance text-slate">{line}</p>}
      {model.drinks.length > 0 && <DrinkBadges kinds={model.drinks} messages={messages} className="mt-3" />}
      {model.sizes.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-1.5">
          {model.sizes.map((size) => (
            <li key={size} className="rounded-full bg-white px-2.5 py-1 text-xs whitespace-nowrap">
              {optionValueText(size, messages, model.volumes)}
            </li>
          ))}
        </ul>
      )}
      {/* A discount on the cheapest variant shows as its two prices; one on dearer variants only, as its mark. */}
      <p className="mt-3 flex flex-wrap items-baseline justify-center gap-x-1.5 text-graphite">
        <Price
          gel={model.fromGel}
          wasGel={model.fromWasGel}
          discount={model.fromDiscount}
          from={!model.onePrice}
          messages={messages}
          className="font-bold"
        />
        {model.fromWasGel === undefined && model.discount !== undefined && <Discount percent={model.discount} />}
        {model.colors > 0 && (
          <span>
            {"· "}
            {colorCount(model.colors, messages)}
          </span>
        )}
      </p>
      {model.soldOut && (
        <p className="mt-3 rounded-full bg-haze px-3 py-1 text-xs font-bold text-slate">{messages.stock.soldOut}</p>
      )}
    </Link>
  );
}
