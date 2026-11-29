import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Camera, Coins, Palette, Ruler, ShoppingBag, type LucideIcon } from "lucide-react";
import { CardGrid } from "@/components/catalog/card-grid";
import { gridModels } from "@/components/catalog/grid-data";
import { HeroBanner, type HeroSlide } from "@/components/catalog/hero-banner";
import { Photo } from "@/components/catalog/photo";
import { focusRing, homeContainer, navyButton } from "@/components/catalog/styles";
import { DrinkBadges } from "@/components/drink-badge";
import { getCatalog } from "@/data/catalog";
import { format, isLocale, localePath } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { taglineOf } from "@/data/content";
import {
  ALL,
  BEST_SELLERS,
  COLOR,
  DRINKS,
  SIZE,
  collectionPath,
  productPath,
  type Product,
  type ProductSummary,
} from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { ORDERS_OPEN } from "@/lib/shop";

// The home page follows owalalife.com's section by section: the banner, the
// row of models under it, "shop by category", a second wide banner, a grid
// where Owala has its photo feed, and the blue band of four short lines. What
// is ours: the texts, and the pictures — built from the catalogue's product
// photos — plus the one thing Owala's page does not say: cold or hot.

/** The models under the banner — Owala's own front row, as far as the catalogue has them. */
const FEATURED = ["freesip", "freesip-sway", "smoothsip-slider", "sun-day-tote"];

/** The bags on the banner of their own, left to right. */
const BAGS = ["sun-day-tote", "puffer", "all-day"];

/** The models that stand on the banner's first slide, left to right. */
const ON_THE_BANNER = ["kids-freesip", "freesip-sway", "freesip", "freesip-tumbler", "smoothsip-slider"];

/** The special edition and the mugs that get a slide of their own while the catalogue has them. */
const HOLIDAY = "holiday-collection";
const MUGS = ["smoothsip-slider", "smoothsip-slider-with-handle"];

/** The model and size whose colours line up on the second banner, and how many of them. */
const WALL = { handle: "freesip", size: "24oz", count: 9 };

/** Cards in the grid near the foot of the page: one row on a wide screen. */
const PREVIEW = 4;

/**
 * The doors under "shop by category", as on Owala's front page: by what one
 * needs a bottle for. Each shows two of its models on a field of colour.
 */
const DOORS = [
  { id: "hydration", models: ["freesip", "freesip-sway"], field: "bg-[linear-gradient(160deg,#d5e9f6_0%,#9ac4e4_100%)]" },
  { id: "coffee", models: ["smoothsip-slider", "smoothsip-slider-with-handle"], field: "bg-[linear-gradient(160deg,#f7dcc6_0%,#e9a577_100%)]" },
  { id: "bags", models: ["sun-day-tote"], field: "bg-[linear-gradient(160deg,#fbe7ae_0%,#f4c14f_100%)]" },
  { id: "accessories", models: ["bottle-boot", "2-in-1-bottle-brush"], field: "bg-[linear-gradient(160deg,#dccdec_0%,#a88dcf_100%)]" },
] as const;

/** One photo per colour of a model, colours in stock first — the cast of a banner slide. */
function colourPhotos(product: Product | undefined, count: number): string[] {
  const photos = new Map<string, string>();
  const variants = [...(product?.variants ?? [])].sort((a, b) => Number(b.available) - Number(a.available));
  for (const variant of variants) if (!photos.has(variant.options[COLOR])) photos.set(variant.options[COLOR], variant.image);
  return [...photos.values()].slice(0, count);
}

/** Where a tint sits on the colour wheel, 0–360; greys, which have no place on it, come after every colour. */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  if (spread < 0.12) return 360 + max;
  const turn = max === r ? ((g - b) / spread) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return (turn * 60 + 360) % 360;
}

/** The plain colours of one model in one size, picked evenly around the colour wheel: a rainbow of bottles. */
function rainbow(product: Product | undefined, size: string, count: number): string[] {
  const plain = (product?.variants ?? [])
    .filter((variant) => variant.options[SIZE] === size && variant.available && variant.hex && !variant.pattern)
    .sort((a, b) => hue(a.hex ?? "") - hue(b.hex ?? ""));
  if (plain.length <= count) return plain.map((variant) => variant.image);
  return Array.from({ length: count }, (_, at) => plain[Math.floor((at * plain.length) / count)].image);
}

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const messages = getMessages(lang);
  const { home, nav } = messages;
  const { hero } = home;
  const { allItems, allModels, getProduct, products } = await getCatalog();

  const models = (handles: readonly string[]) =>
    handles.flatMap((handle) => allModels.find((model) => model.handle === handle) ?? []);

  // One card per model — its first colour in stock — so that the grid shows the breadth of the catalogue.
  const preview = products
    .flatMap((product) => allItems.find((item) => item.handle === product.handle && item.available) ?? [])
    .slice(0, PREVIEW);

  // How many colours the bottles and mugs come in, a colour counted once however many sizes and models have it.
  const colourTotal = new Set(allItems.flatMap((item) => (item.kind === "drinkware" && item.color ? [item.color] : []))).size;

  const shopAll = localePath(lang, collectionPath(ALL));
  const mugs = MUGS.filter((handle) => getProduct(handle));

  // A slide needs something to show: one whose models have left the catalogue is left out.
  const slides: HeroSlide[] = [
    {
      id: "catalog",
      scene: "caramel" as const,
      button: "crimson" as const,
      title: hero.catalogTitle,
      text: hero.catalogText,
      cta: hero.shopNow,
      href: shopAll,
      photos: models(ON_THE_BANNER).map((model) => model.image),
    },
    {
      id: "holiday",
      scene: "berry" as const,
      button: "white" as const,
      title: getProduct(HOLIDAY)?.title ?? "",
      text: hero.holidayText,
      cta: hero.shopNow,
      href: localePath(lang, productPath(HOLIDAY)),
      photos: colourPhotos(getProduct(HOLIDAY), 5),
    },
    {
      id: "coffee",
      scene: "pine" as const,
      button: "navy" as const,
      title: hero.coffeeTitle,
      text: hero.coffeeText,
      cta: hero.shopNow,
      href: `${shopAll}?drinks=hot-cold`,
      photos: mugs.flatMap((handle, index) => colourPhotos(getProduct(handle), index === 0 ? 3 : 2)),
    },
  ].filter((slide) => slide.photos.length > 0);

  // Where each door leads; a door whose models the catalogue lacks stays shut.
  const doorLinks: Record<(typeof DOORS)[number]["id"], string> = {
    hydration: localePath(lang, collectionPath("freesip")),
    coffee: `${shopAll}?drinks=hot-cold`,
    bags: localePath(lang, collectionPath("bags")),
    accessories: localePath(lang, collectionPath("accessories")),
  };
  const doors = DOORS.map((door) => ({ ...door, faces: models(door.models) })).filter((door) => door.faces.length > 0);
  const bags = models(BAGS);

  const wall = rainbow(getProduct(WALL.handle), WALL.size, WALL.count);
  const values: { icon: LucideIcon; text: string }[] = [
    { icon: Palette, text: format(home.values.colors, { count: colourTotal }) },
    { icon: Ruler, text: home.values.sizes },
    { icon: Coins, text: home.values.prices },
    ORDERS_OPEN ? { icon: ShoppingBag, text: home.values.site } : { icon: Camera, text: home.values.byCode },
  ];

  return (
    <>
      <h1 className="sr-only">{home.title}</h1>
      <HeroBanner slides={slides} />

      <section aria-labelledby="featured-title" className={cn(homeContainer, "pt-14 md:pt-[88px]")}>
        <h2 id="featured-title" className="text-center text-[30px] leading-tight font-bold md:text-[40px]">
          {home.featured}
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:mt-8 md:grid-cols-4 md:gap-x-6">
          {models(FEATURED).map((model) => (
            <li key={model.handle}>
              <Link
                href={localePath(lang, productPath(model.handle))}
                className={cn("group flex h-full flex-col items-center rounded-lg text-center", focusRing)}
              >
                <Photo
                  path={model.image}
                  size={250}
                  className="w-[250px] max-w-full transition-transform duration-[250ms] group-hover:-translate-y-[7.5px]"
                />
                <h3 className="mt-1 text-lg font-bold md:text-[22px]">{model.title}</h3>
                <p className="mt-1.5 text-sm text-balance">{taglineOf(model.handle, lang)}</p>
                {model.drinks.length > 0 && <DrinkBadges kinds={model.drinks} messages={messages} short className="mt-3" />}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-center">
          <Link
            href={localePath(lang, collectionPath(BEST_SELLERS))}
            className={cn("inline-flex items-center gap-2 rounded-sm text-lg hover:underline", focusRing)}
          >
            {home.bestSellers}
            <ArrowRight aria-hidden className="size-5" />
          </Link>
        </p>
      </section>

      <section aria-labelledby="categories-title" className={cn(homeContainer, "pt-16 md:pt-[88px]")}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="categories-title" className="text-[30px] leading-tight font-bold md:text-[44px]">
            {home.byCategory}
          </h2>
          <Link href={shopAll} className={navyButton}>
            {nav.shopAll}
          </Link>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-6 md:grid-cols-4 md:gap-x-5">
          {doors.map((door) => (
            <li key={door.id}>
              <Link href={doorLinks[door.id]} className={cn("group block rounded-md", focusRing)}>
                {/* A tile of Owala's proportions; its two bottles stand side by side, larger than the tile is wide. */}
                <div className={cn("relative aspect-[3/4] overflow-hidden rounded-md", door.field)}>
                  <Door faces={door.faces} />
                </div>
                <h3 className="mt-3 text-xl leading-tight font-bold md:text-2xl">{home.doors[door.id].name}</h3>
                <p className="mt-1 text-sm md:text-[15px]">{home.doors[door.id].text}</p>
                <DrinkBadges
                  kinds={DRINKS.filter((kind) => door.faces.some((model) => model.drinks.includes(kind)))}
                  messages={messages}
                  // The line above already says what the door is for; half a phone's width has room for the short mark only.
                  short
                  className="mt-2.5 justify-start"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {wall.length > 0 && (
        <section className="relative mt-16 h-[540px] overflow-hidden bg-[linear-gradient(180deg,#3a4eac_0%,#27357f_100%)] md:mt-[88px] md:h-[650px]">
          <div className="absolute inset-x-0 bottom-0 h-[17%] bg-[linear-gradient(180deg,#1b2560_0%,#141b49_100%)] shadow-[0_-1px_0_rgba(255,255,255,0.12)]" />
          <div className={cn(homeContainer, "relative pt-12 text-white md:pt-16")}>
            <h2 className="max-w-[560px] text-[34px] leading-[1.02] font-black tracking-[-0.34px] text-balance md:text-[52px] md:tracking-[-0.5px]">
              {format(home.wideTitle, { count: colourTotal })}
            </h2>
            <Link
              href={shopAll}
              className="mt-6 inline-flex h-14 items-center rounded-full bg-white px-8 text-base font-bold text-ink transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {home.wideCta}
            </Link>
          </div>
          {/* One model in every colour of the wheel, shoulder to shoulder along the foot of the banner. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-[3.5%] flex items-end justify-center [--s:46vw] sm:[--s:260px] md:[--s:min(30vw,390px)]"
          >
            {wall.map((photo) => (
              <Photo
                key={photo}
                path={photo}
                size={390}
                className="mx-[calc(var(--s)*-0.352)] size-[var(--s)] max-w-none shrink-0 drop-shadow-[0_14px_14px_rgba(0,0,0,0.3)]"
              />
            ))}
          </div>
        </section>
      )}

      {bags.length > 0 && (
        // Where Owala's page turns to its bags: a banner of their own, on a field of sand.
        <section aria-labelledby="bags-title" className={cn(homeContainer, "pt-16 md:pt-[88px]")}>
          <div className="flex flex-col items-center gap-8 rounded-md bg-[linear-gradient(160deg,#f8ead9_0%,#efcfa9_100%)] px-6 py-10 md:flex-row md:gap-10 md:px-12 md:py-12">
            <div className="text-center md:w-[38%] md:text-left">
              <h2 id="bags-title" className="text-[30px] leading-[1.05] font-black text-balance md:text-[42px]">
                {home.bagsTitle}
              </h2>
              <Link href={doorLinks.bags} className={cn(navyButton, "mt-6")}>
                {home.bagsCta}
              </Link>
            </div>
            <ul className="grid w-full flex-1 grid-cols-3 gap-2 md:gap-4">
              {bags.map((bag) => (
                <li key={bag.handle}>
                  <Link
                    href={localePath(lang, productPath(bag.handle))}
                    className={cn("group flex flex-col items-center rounded-md text-center", focusRing)}
                  >
                    <Photo
                      path={bag.image}
                      size={260}
                      className="w-full max-w-[260px] drop-shadow-[0_12px_12px_rgba(0,0,0,0.16)] transition-transform duration-300 group-hover:-translate-y-1.5"
                    />
                    <span className="mt-2 text-sm font-bold text-balance md:text-base">{bag.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="products-title" className={cn(homeContainer, "pt-16 text-center md:pt-[88px]")}>
        <h2 id="products-title" className="text-[30px] leading-tight font-bold md:text-4xl">
          {home.allProducts}
        </h2>
        <Link
          href={shopAll}
          className={cn("mt-2 inline-flex items-center gap-2 rounded-sm text-lg hover:underline md:text-[22px]", focusRing)}
        >
          {format(home.seeAll, { count: allItems.length })}
          <ArrowRight aria-hidden className="size-5" />
        </Link>
        <div className="mt-8 text-left">
          <CardGrid items={preview} models={gridModels(products)} heading="h3" />
        </div>
      </section>

      <section className="mt-16 bg-navy text-white md:mt-[88px]">
        <ul className={cn(homeContainer, "grid grid-cols-2 gap-x-4 gap-y-8 py-9 md:grid-cols-4")}>
          {values.map(({ icon: Icon, text }) => (
            <li key={text} className="flex flex-col items-center gap-2.5 text-center">
              <Icon aria-hidden className="size-6" strokeWidth={1.5} />
              <span className="text-sm font-bold">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** The two bottles of a door: squares wider than the tile, set so that the bottles in their middle stand at a third and at two thirds. */
function Door({ faces }: { faces: ProductSummary[] }) {
  const places = ["left-[-22%]", "right-[-22%] z-10"];
  const alone = "left-1/2 -translate-x-1/2";

  return faces.slice(0, 2).map((model, at) => (
    <Photo
      key={model.handle}
      path={model.image}
      size={340}
      className={cn(
        "absolute bottom-[-3%] w-[106%] max-w-none drop-shadow-[0_12px_12px_rgba(0,0,0,0.18)] transition-transform duration-300 group-hover:-translate-y-1.5",
        faces.length === 1 ? alone : places[at],
      )}
    />
  ));
}
