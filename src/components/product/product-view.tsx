"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { DrinkBadge } from "@/components/drink-badge";
import {
  COLOR,
  SIZE,
  drinksOf,
  initialVariant,
  selectionFromQuery,
  selectionQuery,
  type Product,
  type Variant,
} from "@/lib/catalog";
import { cn } from "@/lib/cn";
import type { LocalContent } from "@/lib/content";
import { IMAGE_BASE } from "@/lib/images";
import { useI18n } from "../i18n-provider";
import { BuyBox } from "./buy-box";
import { Gallery } from "./gallery";
import { ProductDetails, type ModelDetails } from "./product-details";

/** How long a selection has to rest before the address follows it, in ms — see `View`. */
const ADDRESS_DELAY = 300;

type ProductViewProps = {
  product: Product;
  /** What the shop says about the product, in the page's language; null where nothing has been written. */
  content: LocalContent | null;
  /**
   * For a special edition: the models its styles are, by style — "FreeSip® Sway" →
   * that bottle's own texts. Empty for everything else.
   */
  models: Record<string, ModelDetails>;
};

/**
 * A product's title, photos, buy box and details. The variant to open with is
 * named in the address (?Color=…&Size=…), which only the browser knows: the page
 * itself is built ahead of time, and until the browser takes over it shows the
 * default variant.
 */
export function ProductView(props: ProductViewProps) {
  const { product } = props;
  return (
    <Suspense fallback={<View key={product.handle} {...props} asked={initialVariant(product)} />}>
      <ViewFromAddress {...props} />
    </Suspense>
  );
}

function ViewFromAddress(props: ProductViewProps) {
  const { product } = props;
  const asked = initialVariant(product, selectionFromQuery(product, useSearchParams()));
  return <View key={product.handle} {...props} asked={asked} />;
}

type ViewProps = ProductViewProps & {
  /** The variant the address asks for. */
  asked: Variant;
};

function View({ product, content, models, asked }: ViewProps) {
  const { messages } = useI18n();
  const [variant, setVariant] = useState(asked);
  // What the address asked for when the view last looked, and what the view itself last wrote there.
  const [address, setAddress] = useState<{ asked: string; written?: string }>({ asked: asked.id });

  // The address can change under a page that stays open — say, by a cart line of this product in another
  // colour. The view is not rebuilt for that, so it follows by hand. Its own writing comes round the same
  // way and must change nothing: by then the visitor may have picked again.
  if (asked.id !== address.asked) {
    setAddress({ asked: asked.id });
    if (asked.id !== address.written) setVariant(asked);
  }

  // A pick ends up in the address in Owala's own words, ready to be shared — once the picking rests. Every
  // write makes the router take note, and browsers refuse too many in a row (Safari: a hundred in ten
  // seconds), which an arrow key held down over the colours would reach.
  useEffect(() => {
    if (variant.id === asked.id) return;
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", `?${selectionQuery(variant.options)}`);
      setAddress((known) => ({ ...known, written: variant.id }));
    }, ADDRESS_DELAY);
    return () => window.clearTimeout(timer);
  }, [variant, asked.id]);

  const name = [product.title, variant.options[SIZE]].filter(Boolean).join(" ");
  const line = content?.tagline;
  // Cold drinks only, or hot ones as well — a special edition can be either, by the style chosen; a bag is neither.
  const drinks = drinksOf(product, variant.options);

  return (
    <>
    {/* Owala's product page: one band across the screen, grey all over from `lg` up. Below that only the title
        and the photos stand on grey, and the choices go on on white. */}
    <div className="lg:bg-fog">
      <div
        className={cn(
          // The title comes first on a phone, above the photos; from `lg` up it heads the column of choices,
          // and the photos take the whole height beside the two.
          "mx-auto grid w-full max-w-[1264px] [grid-template-areas:'title'_'gallery'_'choices']",
          "lg:grid-cols-[minmax(0,1fr)_450px] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:px-8 lg:py-14",
          "lg:[grid-template-areas:'gallery_title'_'gallery_choices'] xl:gap-x-16",
        )}
      >
        <div className="bg-fog px-4 pt-6 text-center [grid-area:title] md:px-8 lg:p-0 lg:text-left">
          <h1 className="text-[32px] leading-10 font-bold text-balance text-ink lg:text-4xl">{product.title}</h1>
          {line && <p className="mt-3 text-balance">{line}</p>}
          {drinks && <DrinkBadge kind={drinks} messages={messages} className="mt-3" />}
        </div>

        {/* A long list of colours scrolls past the photos, which stay where the visitor can see them change. */}
        <div className="bg-fog px-4 pt-4 pb-3 [grid-area:gallery] md:px-8 lg:sticky lg:top-6 lg:self-start lg:p-0">
          <Gallery
            variantId={variant.id}
            // The same photo can be listed twice; it is shown once.
            photos={[...new Set([variant.image, ...(variant.gallery ?? [])])]}
            alt={[name, variant.options[COLOR]].filter(Boolean).join(" — ")}
          />
        </div>

        <div className="px-4 pb-10 [grid-area:choices] md:px-8 lg:p-0">
          {/* Between a phone and `lg` the screen is wider than a row of choices should be. */}
          <div className="mx-auto max-w-[590px] lg:max-w-none">
            <BuyBox product={product} variant={variant} onSelect={setVariant} />
          </div>
        </div>
      </div>
    </div>
    <ProductDetails
      content={content}
      guide={product.guide ? `${IMAGE_BASE}${product.guide}` : null}
      model={models[variant.options.Style ?? ""] ?? null}
    />
    </>
  );
}
