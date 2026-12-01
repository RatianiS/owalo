import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { gridCategories, gridModels } from "@/components/catalog/grid-data";
import { ModelTile } from "@/components/catalog/model-tile";
import { ProductGrid } from "@/components/catalog/product-grid";
import { container, quietButton } from "@/components/catalog/styles";
import { getCatalog } from "@/data/catalog";
import { format, isLocale, localePath, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { categoryName, modelCount } from "@/i18n/options";
import { ALL, BEST_SELLERS, LAST_CHANCE, collectionPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";

type Props = { params: Promise<{ lang: string; handle: string }> };

// One page per collection of the catalogue, built ahead of time. The catalogue is in the database and can
// gain a category after the site was built: its page is then built the first time somebody asks for it.
// Any other handle is a 404.
export async function generateStaticParams() {
  const { collectionPages } = await getCatalog();
  return collectionPages.map((handle) => ({ handle }));
}

/** The title of every collection page: centred, as on Owala's. */
const title = "pt-8 pb-5 text-center text-[30px] leading-tight font-bold text-graphite md:pt-10 md:text-[38px]";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, handle } = await params;
  const { bestSellers, collectionPages, getCategory } = await getCatalog();
  if (!isLocale(lang) || !collectionPages.includes(handle)) notFound();
  const messages = getMessages(lang);
  const category = getCategory(handle);
  const name = categoryName(handle, messages, category?.title);
  const path = collectionPath(handle);
  // A page of models says how many it has; a page of colours, what it lists.
  const models = category ? category.products.length : handle === BEST_SELLERS ? bestSellers.length : null;

  const description =
    models !== null
      ? format(messages.collection.metaDescription, { category: name, models: modelCount(models, messages) })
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
  const catalog = await getCatalog();
  const { allItems, bestSellers, categoryModels, collectionPages, getCategory, lastChanceItems } = catalog;
  if (!isLocale(lang) || !collectionPages.includes(handle)) notFound();
  const messages = getMessages(lang);
  const category = getCategory(handle);
  const name = categoryName(handle, messages, category?.title);

  // A category is a page of its models, as on Owala's — and so are the best sellers, which are models of
  // several categories: from there, "every colour" is every colour of the shop.
  const models = category ? categoryModels(category) : handle === BEST_SELLERS ? bestSellers : null;
  if (models) {
    const everyColour = localePath(lang, collectionPath(ALL));
    return (
      <div className={cn(container, "pb-16")}>
        <h1 className={title}>{name}</h1>
        <ul className="flex flex-wrap justify-center pt-5">
          {models.map((model, index) => (
            <li key={model.handle} className="mb-[30px] w-full max-w-[380px] md:mx-[15px] md:max-w-[330px]">
              <ModelTile model={model} line={catalog.taglineOf(model.handle, lang)} locale={lang} messages={messages} heading="h2" eager={index < 3} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-center">
          <Link href={category ? `${everyColour}?category=${handle}` : everyColour} className={quietButton}>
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
        categories={gridCategories(catalog.categories, messages)}
        models={gridModels(catalog.products)}
      />
    </div>
  );
}
