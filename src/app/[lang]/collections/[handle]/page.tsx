import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { gridCategories, gridModels } from "@/components/catalog/grid-data";
import { ModelTile } from "@/components/catalog/model-tile";
import { ProductGrid } from "@/components/catalog/product-grid";
import { container, quietButton } from "@/components/catalog/styles";
import { allItems, categoryModels, collectionHandles, getCategory, lastChanceItems } from "@/data/catalog";
import { format, isLocale, localePath, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { categoryName, modelCount } from "@/i18n/options";
import { ALL, LAST_CHANCE, collectionPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";

type Props = { params: Promise<{ lang: string; handle: string }> };

// One page per collection of the catalogue, built ahead of time; any other handle is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return collectionHandles.map((handle) => ({ handle }));
}

/** The title of every collection page: centred, as on Owala's. */
const title = "pt-8 pb-5 text-center text-[30px] leading-tight font-bold text-graphite md:pt-10 md:text-[38px]";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, handle } = await params;
  if (!isLocale(lang) || !collectionHandles.includes(handle)) notFound();
  const messages = getMessages(lang);
  const category = getCategory(handle);
  const name = categoryName(handle, messages, category?.title);
  const path = collectionPath(handle);

  const description = category
    ? format(messages.collection.metaDescription, {
        category: name,
        models: modelCount(category.products.length, messages),
      })
    : handle === LAST_CHANCE
      ? messages.shop.lastChanceDescription
      : messages.shop.metaDescription;

  return {
    title: `${name} — Owala Space`,
    description,
    // The page is one and the same whatever its address filters by.
    alternates: {
      canonical: localePath(lang, path),
      languages: Object.fromEntries(locales.map((locale) => [locale, localePath(locale, path)])),
    },
  };
}

export default async function CollectionPage({ params }: Props) {
  const { lang, handle } = await params;
  if (!isLocale(lang) || !collectionHandles.includes(handle)) notFound();
  const messages = getMessages(lang);
  const category = getCategory(handle);
  const name = categoryName(handle, messages, category?.title);

  // A category is a page of its models, as on Owala's.
  if (category) {
    return (
      <div className={cn(container, "pb-16")}>
        <h1 className={title}>{name}</h1>
        <ul className="flex flex-wrap justify-center pt-5">
          {categoryModels(category).map((model, index) => (
            <li key={model.handle} className="mb-[30px] w-full max-w-[380px] md:mx-[15px] md:max-w-[330px]">
              <ModelTile model={model} locale={lang} messages={messages} heading="h2" eager={index < 3} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-center">
          <Link href={`${localePath(lang, collectionPath(ALL))}?category=${handle}`} className={quietButton}>
            {messages.collection.allColors}
          </Link>
        </p>
      </div>
    );
  }

  // The other two are lists of colours: everything, and what is on its way out.
  return (
    <div className={cn(container, "pb-20")}>
      <h1 className={title}>{name}</h1>
      <ProductGrid
        items={handle === LAST_CHANCE ? lastChanceItems : allItems}
        categories={gridCategories(messages)}
        models={gridModels}
      />
    </div>
  );
}
