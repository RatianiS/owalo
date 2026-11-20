import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/product/product-view";
import { RelatedModels } from "@/components/product/related-models";
import { allModels, categoriesOf, categoryModels, getProduct, products } from "@/data/catalog";
import { format, isLocale, localePath, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { colorCount, optionValueText } from "@/i18n/options";
import { COLOR, SIZE, optionRows, productPath, type Product, type ProductSummary } from "@/lib/catalog";

type Props = { params: Promise<{ lang: string; handle: string }> };

/** How many other models a product page ends with — one row of tiles. */
const RELATED = 4;

// One page per product of the catalogue, built ahead of time; any other handle is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return products.map((product) => ({ handle: product.handle }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, handle } = await params;
  const product = getProduct(handle);
  if (!isLocale(lang) || !product) notFound();
  const messages = getMessages(lang);

  const sizes = optionRows(product).find((option) => option.name === SIZE)?.values ?? [];
  const colors = product.options.find((option) => option.name === COLOR)?.values ?? [];
  const path = productPath(product.handle);

  return {
    title: `${product.title} — Owala Space`,
    description: format(messages.product.metaDescription, {
      title: product.title,
      sizes: sizes.map((size) => optionValueText(size, messages)).join(", "),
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
function relatedModels(product: Product): ProductSummary[] {
  const others = (models: ProductSummary[]) => models.filter((model) => model.handle !== product.handle);
  const category = categoriesOf(product.handle)[0];
  const neighbours = category ? others(categoryModels(category)) : [];
  return (neighbours.length > 0 ? neighbours : others(allModels)).slice(0, RELATED);
}

export default async function ProductPage({ params }: Props) {
  const { lang, handle } = await params;
  const product = getProduct(handle);
  if (!isLocale(lang) || !product) notFound();
  const messages = getMessages(lang);
  const related = relatedModels(product);

  return (
    <>
      <ProductView product={product} />
      {related.length > 0 && <RelatedModels locale={lang} heading={messages.product.related} models={related} />}
    </>
  );
}
