import Link from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import { productPath, type ProductSummary } from "@/lib/catalog";
import { imageSrcSet, imageUrl } from "@/lib/images";

/** The width a tile's photo is asked for from the image CDN, in px — as wide as it is ever shown. */
const PHOTO = 160;

type RelatedModelsProps = {
  locale: Locale;
  heading: string;
  /** The models to offer — one row of tiles from `md` up. */
  models: ProductSummary[];
};

/** How a product page ends: a few more models, each a small tile that leads to its own page. */
export function RelatedModels({ locale, heading, models }: RelatedModelsProps) {
  return (
    <section aria-labelledby="related-models" className="mx-auto w-full max-w-[1264px] px-4 py-12 md:px-8 lg:py-16">
      <h2 id="related-models" className="text-center text-2xl font-bold">
        {heading}
      </h2>
      {/* Two to a row on a phone, four from `md`; a row that is not full stays in the middle, under the heading. */}
      <ul className="mt-8 flex flex-wrap justify-center gap-4">
        {models.map((model) => (
          <li key={model.handle} className="w-[calc(50%-0.5rem)] md:w-[calc(25%-0.75rem)]">
            <Link
              href={localePath(locale, productPath(model.handle))}
              className="group block h-full bg-fog px-5 py-8 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {/* The title beside it says what the photo shows. */}
              <img
                src={imageUrl(model.image, PHOTO, { still: true })}
                srcSet={imageSrcSet(model.image, PHOTO, { still: true })}
                alt=""
                width={PHOTO}
                height={PHOTO}
                loading="lazy"
                decoding="async"
                className="mx-auto aspect-square w-full max-w-40 object-contain transition-transform duration-300 group-hover:-translate-y-[7.5px] group-focus-visible:-translate-y-[7.5px]"
              />
              <span className="mt-4 block text-lg font-bold text-balance text-graphite">{model.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
