import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ModelDetails } from "@/components/product/product-details";
import { ProductView } from "@/components/product/product-view";
import { RelatedModels } from "@/components/product/related-models";
import { getCatalog, type Catalog } from "@/data/catalog";
import { format, isLocale, localePath, locales, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { colorCount, optionValueText } from "@/i18n/options";
import {
  COLOR,
  SIZE,
  modelOfStyle,
  optionRows,
  productPath,
  sizeIsVolume,
  type Product,
  type ProductSummary,
} from "@/lib/catalog";
import { IMAGE_BASE } from "@/lib/images";

type Props = { params: Promise<{ lang: string; handle: string }> };

/** How many other models a product page ends with — one row of tiles. */
const RELATED = 4;

// One page per product of the catalogue, built ahead of time. The catalogue is in the database: a product
// added in the admin panel gets its page the first time somebody asks for it, without the site being built
// again. Any other handle is a 404.
export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((product) => ({ handle: product.handle }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, handle } = await params;
  const { getContent, getProduct } = await getCatalog();
  const product = getProduct(handle);
  if (!isLocale(lang) || !product) notFound();
  const messages = getMessages(lang);

  const sizes = optionRows(product).find((option) => option.name === SIZE)?.values ?? [];
  const colors = product.options.find((option) => option.name === COLOR)?.values ?? [];
  const path = productPath(product.handle);
  const content = getContent(product.handle, lang);

  return {
    title: `${product.title} — Owala Space`,
    // What the shop says about it; until that is written, what the catalogue knows: sizes and colours.
    description:
      content?.description ??
      format(messages.product.metaDescription, {
        title: product.title,
        sizes: sizes.map((size) => optionValueText(size, messages, sizeIsVolume(product))).join(", "),
        colors: colorCount(colors.length, messages),
      }),
    // The page is one and the same whichever variant its address asks for.
    alternates: {
      canonical: localePath(lang, path),
      languages: Object.fromEntries(locales.map((locale) => [locale, localePath(locale, path)])),
    },
  };
}

/**
 * More of what the visitor is looking at: the other models of the product's
 * first category in Owala's menu. A product that shares its category with
 * nothing, or sits in none, is followed by the first models of the catalogue.
 */
function relatedModels(product: Product, { allModels, categoriesOf, categoryModels }: Catalog): ProductSummary[] {
  const others = (models: ProductSummary[]) => models.filter((model) => model.handle !== product.handle);
  const category = categoriesOf(product.handle)[0];
  const neighbours = category ? others(categoryModels(category)) : [];
  return (neighbours.length > 0 ? neighbours : others(allModels)).slice(0, RELATED);
}

/**
 * A special edition is a set of ordinary models in colours of its own, and its
 * styles are named after them. For each style that is a model of the catalogue:
 * what the shop says about that model — the page shows it under the collection.
 */
function modelsOfStyles(product: Product, locale: Locale, { getContent, getProduct, standardModels }: Catalog): Record<string, ModelDetails> {
  const models: Record<string, ModelDetails> = {};
  // A spare lid's style names a model too — the one it fits. It is no bottle, and has no bottle's details.
  if (product.kind !== "drinkware") return models;
  const styles = new Set(product.variants.map((variant) => variant.options.Style).filter(Boolean));
  for (const style of styles) {
    const handle = modelOfStyle(style, standardModels);
    const model = handle && handle !== product.handle ? getProduct(handle) : undefined;
    const content = model && getContent(model.handle, locale);
    if (!model || !content) continue;
    models[style] = {
      title: model.title,
      href: localePath(locale, productPath(model.handle)),
      content,
      guide: model.guide ? `${IMAGE_BASE}${model.guide}` : null,
    };
  }
  return models;
}

export default async function ProductPage({ params }: Props) {
  const { lang, handle } = await params;
  const catalog = await getCatalog();
  const product = catalog.getProduct(handle);
  if (!isLocale(lang) || !product) notFound();
  const messages = getMessages(lang);
  const related = relatedModels(product, catalog);

  return (
    <>
      <ProductView
        product={product}
        content={catalog.getContent(product.handle, lang)}
        models={modelsOfStyles(product, lang, catalog)}
      />
      {related.length > 0 && <RelatedModels locale={lang} heading={messages.product.related} models={related} />}
    </>
  );
}
