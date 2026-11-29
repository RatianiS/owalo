// Mirrors the catalogue of Owala's US shop (owalalife.com): its categories — the
// collections of the Drinkware menu, the special editions, the bags and the
// accessories —, their products, the options a visitor can pick there (size /
// material / style / colour), photos, every colour's own tint and regular prices
// in USD.
//
//   npm run sync:catalog               mirror, then merge into the database
//   npm run sync:catalog -- --dry-run  mirror, and only say what the database would get
//   npm run sync:catalog -- --no-db    mirror, and leave the database alone
//
// The mirror is written to scripts/data/owala-catalog.json — a snapshot to look
// over (git diff) and to fill a new database from (npm run catalog:import). The
// site does not read that file: it reads MongoDB, which this script merges the
// mirror into at the end. The merge rewrites what Owala says about a product and
// leaves what the shop decided in the admin panel — a price in lari, a discount,
// hidden, deleted, a product of its own — exactly as it is; what Owala no longer
// sells is marked as gone, never deleted (scripts/lib/catalog-merge.mjs).
//
// What Owala has and the shop did not have before — a new model, a new colour or
// size — goes into the database with its photos and its dollar price and is NOT
// shown on the site: it waits for the shop's yes in the admin panel, under
// „Owala-ს სიახლეები“. So the script can run by itself, on a timer: nothing new
// reaches the site unseen.
//
// Sources, all public and all used by Owala's own pages:
// - the data every page shares (the "root" route): the header menu with its
//   categories and best sellers, and the tints the shop gives each colour;
// - the route data behind every product page (`/products/<handle>.data`) — the
//   variants the US storefront shows, the layout of its option rows and the
//   photo gallery of every colour;
// - the Storefront API, to list the products of a collection the menu does not spell out.
//
// Beside the catalogue the script leaves, for every product, what Owala's page
// says about it — description, features, dimensions, care, questions — in
// .cache/owala/<handle>.json. That folder is not part of the site and not in
// git: it is what the shop's own texts are written from, in the shop's own
// words — the texts in src/data/product-content.json, and the ones stored in
// the database with `npm run content:set`. The script ends with the products
// that have no text yet, in neither place.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describeMerge, mergeCatalog } from "./lib/catalog-merge.mjs";
import { databaseLine } from "./lib/databases.mjs";
import { connect, hasDatabase, loadEnv } from "./lib/env.mjs";

const ORIGIN = "https://owalalife.com";
const STOREFRONT_API = `${ORIGIN}/api/unstable/graphql.json`;
const ROOT_ROUTE = "root";
const PRODUCT_ROUTE = "routes/($locale).products.$productHandle";
const PAGE_ROUTE = "routes/($locale).pages.$handle";
const IMAGE_BASE = "https://cdn.shopify.com/s/files/1/0439/2537/3087/";
const OUTPUT = fileURLToPath(new URL("./data/owala-catalog.json", import.meta.url));
const CONTENT = fileURLToPath(new URL("../src/data/product-content.json", import.meta.url));
const SOURCE_DIR = fileURLToPath(new URL("../.cache/owala/", import.meta.url));

/** The header menu whose collections become the first categories. */
const MENU = "drinkware";

/** The menu's list of what sells best: it orders the home page's front row. */
const BEST_SELLERS = "best-sellers";

/**
 * The categories that follow the menu's own, in this order. Each is one of the
 * shop's collections; `kind` says what its products are — and so what a page
 * shows for them: only drinkware has a volume and a "cold or hot".
 */
const COLLECTIONS = [
  { handle: "special-edition", kind: "drinkware" },
  { handle: "bags", kind: "bag" },
  { handle: "accessories", kind: "accessory" },
];

/** Copies of a product made for another market (Australia, UK, Canada, Europe). */
const REGIONAL = /-(apac|uk|ca|emea|eu|au)$/;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, init) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await sleep(1500 * attempt);
    try {
      const response = await fetch(url, { redirect: "manual", ...init });
      // 202 is what the storefront answers for a redirect inside route data.
      if (response.status === 200 || response.status === 202 || response.status === 404) return response;
      lastError = new Error(`${url} → HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/**
 * Decodes the first chunk of a React Router "single fetch" payload (turbo-stream):
 * a flat JSON array in which objects and arrays point at other slots by index.
 */
function decodeRouteData(text) {
  const flat = JSON.parse(text.split("\n")[0]);
  const special = { [-2]: NaN, [-3]: -Infinity, [-4]: -0, [-5]: null, [-6]: Infinity };
  const cache = new Map();
  const read = (index) => {
    if (index < 0) return special[index]; // -1 (hole) and -7 (undefined) fall through to undefined
    if (cache.has(index)) return cache.get(index);
    const raw = flat[index];
    if (raw === null || typeof raw !== "object") {
      cache.set(index, raw);
      return raw;
    }
    if (Array.isArray(raw)) {
      if (typeof raw[0] === "string") {
        // A typed value. Dates and redirects are read; the rest (promises of data that arrives later,
        // errors…) holds nothing the catalogue needs, and a promise's number is its id, not a slot.
        const [type, payload] = raw;
        const value = type === "D" ? new Date(payload).toISOString() : { type };
        cache.set(index, value);
        if (type === "SingleFetchRedirect") value.value = read(payload);
        return value;
      }
      const list = [];
      cache.set(index, list);
      for (const item of raw) list.push(read(item));
      return list;
    }
    const object = {};
    cache.set(index, object);
    for (const key of Object.keys(raw)) object[read(Number(key.slice(1)))] = read(raw[key]);
    return object;
  };
  return read(0);
}

/** The data one route of a page was rendered from, or null where the shop has no such page. */
async function fetchRouteData(pathAndQuery, route, hops = 0) {
  const page = new URL(pathAndQuery, ORIGIN);
  const data = new URL(`${page.pathname}.data`, ORIGIN);
  for (const [key, value] of page.searchParams) data.searchParams.append(key, value);
  data.searchParams.set("_routes", route);

  const response = await request(data);
  if (response.status === 404) return null;
  const decoded = decodeRouteData(await response.text());

  // Without a selection in the URL a product page first redirects to its default colour and size.
  if (decoded?.type === "SingleFetchRedirect") {
    if (hops >= 3) throw new Error(`${pathAndQuery}: too many redirects`);
    return fetchRouteData(decoded.value.redirect, route, hops + 1);
  }
  return decoded?.[route]?.data ?? null;
}

async function fetchProductPage(handle) {
  const route = await fetchRouteData(`/products/${handle}`, PRODUCT_ROUTE);
  return route?.product ? route : null;
}

async function fetchCollection(handle) {
  const query = `query($handle: String!) { collection(handle: $handle) { title products(first: 100) { nodes { handle } } } }`;
  const response = await request(STOREFRONT_API, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { handle } }),
  });
  const body = await response.json();
  if (body.errors) throw new Error(`Storefront API: ${JSON.stringify(body.errors).slice(0, 300)}`);
  const collection = body.data.collection;
  return { title: collection?.title ?? handle, handles: (collection?.products.nodes ?? []).map((node) => node.handle) };
}

const drinkwareMenu = (frame) =>
  (frame.navigationDataWithCollections?.mainLinks ?? []).find((link) => link.drawerKey === MENU)?.subCategories ?? [];

/** The collections of the Drinkware menu, as the shop orders them: FreeSip® Family, Tumblers, Kids' Products, Accessories. */
function menuCategories(frame) {
  return drinkwareMenu(frame)
    .flatMap((entry) => entry.collections ?? [])
    .map((collection) => ({
      handle: collection.handle,
      title: collection.name,
      products: (collection.products ?? []).map((product) => product.handle),
    }));
}

/** The products of the menu's "Best Sellers", best first. */
function bestSellers(frame) {
  const list = drinkwareMenu(frame).find((entry) => entry.collection?.handle === BEST_SELLERS);
  return (list?.collection.products ?? []).map((product) => product.handle);
}

/** Every page-builder component with the given name, anywhere in the page. */
function findComponents(node, name, found = []) {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    for (const item of node) findComponents(item, name, found);
    return found;
  }
  if (node.component?.name === name) found.push(node.component.options ?? {});
  for (const key of Object.keys(node)) findComponents(node[key], name, found);
  return found;
}

/** A photo as a path below IMAGE_BASE — or null for one hosted elsewhere (most of those links are dead). */
const imagePath = (url) => (typeof url === "string" && url.startsWith(IMAGE_BASE) ? url.slice(IMAGE_BASE.length) : null);

const ENTITIES = {
  amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  ndash: "–", mdash: "—", reg: "®", trade: "™", deg: "°",
};

/** A piece of page HTML as plain text: one line per paragraph, a dash before every list item. */
function plain(html) {
  return String(html ?? "")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<(br|\/p|\/div|\/h\d|\/li|\/ul|\/ol)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (entity, name) => ENTITIES[name.toLowerCase()] ?? entity)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && line !== "-")
    .join("\n");
}

/** Keeps the first of the entries that read the same. */
function unique(entries, key) {
  const seen = new Set();
  return entries.filter((entry) => {
    const id = key(entry).toLowerCase();
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Names that tell one of Owala's guides from another. */
const GUIDE_WORDS = ["sway", "tumbler", "twist", "slider", "kids", "boot", "brush", "tote", "cloud", "puffer", "crossbody", "collapsible"];

/**
 * The page's usage or care guide, a PDF, as a path below IMAGE_BASE — where one of the guides it links is
 * about this product. Pages are copied from one another and keep the guides of the page they came from, so a
 * guide counts by its file name: every word of the product's handle it carries speaks for it, every other
 * model's name against.
 */
function guideOf(blocks, handle) {
  const links = findComponents(blocks, "DetailTabs")
    .flatMap((options) => options.tabs ?? [])
    .map((tab) => imagePath(String(tab.pdfLink ?? "").split("?")[0]))
    .filter((path) => path?.toLowerCase().endsWith(".pdf"));
  const words = handle.split("-").filter((word) => word.length > 2 && !["the", "with", "and", "replacement", "collection"].includes(word));
  let best = null;
  for (const path of new Set(links)) {
    // "Non_collapsible" is the guide of the tote that does not fold.
    const name = ` ${path.toLowerCase().replace(/non[^a-z0-9]*collapsible/g, "rigid").replace(/[^a-z0-9]+/g, " ")} `;
    const matched = words.filter((word) => name.includes(word)).length;
    const foreign = GUIDE_WORDS.filter((word) => !words.includes(word) && name.includes(word)).length;
    const score = matched * 2 - foreign * 3;
    if (matched > 0 && score > 0 && (!best || score > best.score)) best = { path, score };
  }
  return best?.path ?? null;
}

/** SKU → the extra photos Owala shows after the main one (lid, spout, lifestyle…). */
function galleryBySku(blocks) {
  const galleries = new Map();
  const sources = [
    ...findComponents(blocks, "ProductBuyBox").map((options) => options.media?.variants),
    ...findComponents(blocks, "ImageCarousel").map((options) => options.variants),
  ];
  for (const entries of sources) {
    for (const entry of entries ?? []) {
      const images = (entry.images ?? []).map((item) => imagePath(item?.image)).filter(Boolean);
      if (!images.length) continue;
      for (const sku of String(entry.skuFilter ?? "").split(",")) {
        const key = sku.trim().toUpperCase();
        if (key && !galleries.has(key)) galleries.set(key, images);
      }
    }
  }
  return galleries;
}

/** "Style: Handle / No Handle"-like rows that switch between two products. */
function linkedRows(blocks, handles) {
  const rows = [];
  for (const options of findComponents(blocks, "ProductBuyBox")) {
    for (const row of options.linkedProductRows ?? []) {
      const products = (row.products ?? [])
        .map((item) => ({ label: item.label, handle: String(item.handle ?? "").replace(/^\//, "") }))
        .filter((item) => item.label && handles.has(item.handle));
      if (row.label && products.length > 1) rows.push({ label: row.label, products });
    }
  }
  return rows;
}

/** The option rows above the colour swatches, in Owala's order. */
function optionOrder(blocks, product) {
  const names = product.options.map((option) => option.name).filter((name) => name !== "Color");
  const configured = [
    ...findComponents(blocks, "ProductBuyBox")
      .flatMap((options) => options.optionRows ?? [])
      .filter((row) => row.showOnLocale !== false)
      .map((row) => row.option),
    // Pages built before the buy box list their rows as separate selectors.
    ...findComponents(blocks, "OptionSelector").map((options) => options.option),
  ].filter((name) => names.includes(name));
  return [...new Set([...configured, ...names])];
}

function toVariant(node, galleries, lastChance, tints) {
  const price = Number(node.price.amount);
  const compareAt = Number(node.compareAtPrice?.amount ?? 0);
  const variant = {
    id: node.id.split("/").pop(),
    sku: node.sku,
    options: Object.fromEntries(node.selectedOptions.map((option) => [option.name, option.value])),
    // The regular price: a crossed-out "compare at" price wins over the sale price.
    usd: Math.max(price, compareAt),
    available: node.availableForSale === true,
    image: imagePath(node.image.url),
  };

  // How the shop paints this colour: the dot on its cards and the "Add to cart" button on its page.
  const tint = tints[String(variant.options.Color ?? "").toLowerCase()];
  if (HEX.test(tint?.colorHex ?? "")) variant.hex = tint.colorHex.toLowerCase();
  if (HEX.test(tint?.addCartBackgroundColor ?? "")) {
    variant.button = tint.addCartBackgroundColor.toLowerCase();
    const text = String(tint.addCartTextColor ?? "").toLowerCase();
    if (HEX.test(text) && text !== "#ffffff" && text !== "#fff") variant.buttonText = text;
  }

  if ((node.metafields ?? []).some((field) => field?.key === "pattern" && field.value === "true")) variant.pattern = true;
  if (lastChance.has(node.id)) variant.lastChance = true;
  const gallery = (galleries.get(String(node.sku).toUpperCase()) ?? []).filter((image) => image !== variant.image);
  if (gallery.length) variant.gallery = gallery;
  return variant;
}

/**
 * A colour marked down without a "compare at" price still costs less than its
 * siblings. Sale prices are ignored, so a lone colour priced below what its size
 * and material start at gets that starting price instead. The starting price is
 * the lowest one that at least two colours share.
 */
function undoMarkdowns(product) {
  const groups = new Map();
  for (const variant of product.variants) {
    const key = JSON.stringify(Object.entries(variant.options).filter(([name]) => name !== "Color"));
    groups.set(key, [...(groups.get(key) ?? []), variant]);
  }
  const corrected = [];
  for (const variants of groups.values()) {
    if (variants.length < 4) continue; // too few colours to tell what the usual price is
    const counts = new Map();
    for (const variant of variants) counts.set(variant.usd, (counts.get(variant.usd) ?? 0) + 1);
    const shared = [...counts].filter(([, count]) => count >= 2).map(([usd]) => usd);
    if (!shared.length) continue;
    const base = Math.min(...shared);
    for (const variant of variants) {
      if (variant.usd < base) {
        corrected.push(`${product.handle} ${Object.values(variant.options).join(" / ")}: $${variant.usd} → $${base}`);
        variant.usd = base;
      }
    }
  }
  return corrected;
}

function toProduct(page, handles, tints, kind) {
  const source = page.product;
  const blocks = page.page?.data?.blocks;
  const galleries = galleryBySku(blocks);
  const lastChance = new Set(page.lastChanceVariantIds ?? []);
  const header = findComponents(blocks, "ProductBuyBox")[0]?.header;
  const product = {
    handle: source.handle,
    // The collection pages are named a little differently than the product itself ("Holiday" → "Holiday Collection").
    title: header?.title?.trim() || source.title,
    // What it is: "drinkware", "bag" or "accessory".
    kind,
    optionOrder: optionOrder(blocks, source),
    options: source.options.map((option) => ({ name: option.name, values: option.optionValues.map((value) => value.name) })),
    variants: source.variants.nodes
      .filter((node) => node?.sku && imagePath(node.image?.url))
      .map((node) => toVariant(node, galleries, lastChance, tints)),
  };
  const linked = linkedRows(blocks, handles);
  if (linked.length) product.linked = linked;
  const guide = guideOf(blocks, source.handle);
  if (guide) product.guide = guide;
  return product;
}

/**
 * What Owala's page says about a product, as plain text: what the shop's own
 * description of it is written from. None of it goes into the catalogue.
 */
function sourceOf(page, product) {
  const blocks = page.page?.data?.blocks;
  // A page can hold several buy boxes — one per screen size or market —, and not each has the line under the title.
  const header = findComponents(page.page, "ProductBuyBox")
    .map((options) => options.header)
    .find((candidate) => candidate?.tagline);
  const tabs = findComponents(blocks, "DetailTabs")
    .flatMap((options) => options.tabs ?? [])
    .map((tab) => ({ title: [tab.title, tab.subtitle].filter(Boolean).join(" / "), text: plain(tab.content) }));
  const details = findComponents(blocks, "ProductDetails")
    .flatMap((options) => options.detailBlocks ?? [])
    .map((block) => ({ title: String(block.heading ?? ""), text: plain(block.content) }));
  const questions = findComponents(blocks, "FAQ")
    .flatMap((options) => options.sections ?? [])
    .flatMap((section) => section.questions ?? [])
    .map((entry) => ({ question: plain(entry.question ?? entry.title), answer: plain(entry.answer ?? entry.content) }));
  return {
    handle: product.handle,
    title: product.title,
    kind: product.kind,
    url: `${ORIGIN}/products/${product.handle}`,
    tagline: header?.tagline ?? "",
    description: plain(page.product.descriptionHtml ?? page.product.description),
    sections: unique([...tabs, ...details].filter((entry) => entry.text), (entry) => entry.text),
    questions: unique(questions.filter((entry) => entry.question && entry.answer), (entry) => entry.question),
    // Headlines and captions of the page's picture rows: what Owala itself puts first about the product.
    captions: unique(findComponents(blocks, "Text").map((options) => plain(options.text)), (text) => text).filter(
      (text) => text !== product.title && !/^#owala$/i.test(text),
    ),
    options: product.options,
    prices: [...new Set(product.variants.map((variant) => variant.usd))].sort((a, b) => a - b),
    guide: product.guide ? `${IMAGE_BASE}${product.guide}` : null,
  };
}

/** The questions of Owala's help page that are about the products themselves — not about orders, warranty or engraving. */
async function helpQuestions() {
  const route = await fetchRouteData("/pages/faq", PAGE_ROUTE);
  const questions = findComponents(route?.page, "FAQ")
    .flatMap((options) => options.sections ?? [])
    .flatMap((section) => section.questions ?? [])
    .map((entry) => ({ question: plain(entry.question ?? entry.title), answer: plain(entry.answer ?? entry.content) }))
    .filter((entry) => entry.question && entry.answer);
  const aside = /order|warranty|return|ship|payment|custom|corporate|bulk|units|color drop|delivered/i;
  return unique(questions, (entry) => entry.question).filter((entry) => !aside.test(entry.question));
}

/**
 * Merges the mirror into the database .env.local names — unless told not to, or there is none to merge into.
 * Returns what to say about it, and the handles of the products the database has a text for.
 */
async function intoDatabase(catalog) {
  const texts = new Set();
  if (process.argv.includes("--no-db")) return { lines: ["The database was left alone (--no-db). To merge the snapshot into it: npm run catalog:import"], texts };
  loadEnv();
  if (!hasDatabase()) {
    return { lines: ["MONGODB_URI is not set, so only the snapshot was written. Once .env.local has it: npm run catalog:import"], texts };
  }
  const dryRun = process.argv.includes("--dry-run");
  const { client, db, name } = await connect();
  try {
    const lines = [databaseLine(name), ...describeMerge(await mergeCatalog(db, catalog, { dryRun }), name)];
    if (!dryRun) lines.push("The site shows a change to what it sells already within ten minutes — at once after “საიტის განახლება” in the admin panel.");
    for (const handle of await db.collection("content").distinct("_id")) texts.add(handle);
    return { lines, texts };
  } finally {
    await client.close();
  }
}

/** Compact, diff-friendly JSON: one variant per line. */
function serialize(catalog) {
  const { products, ...meta } = catalog;
  const lines = ["{"];
  for (const [key, value] of Object.entries(meta)) lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(value)},`);
  lines.push(`  "products": [`);
  products.forEach((product, index) => {
    const { variants, ...rest } = product;
    lines.push("    {");
    for (const [key, value] of Object.entries(rest)) lines.push(`      ${JSON.stringify(key)}: ${JSON.stringify(value)},`);
    lines.push(`      "variants": [`);
    variants.forEach((variant, i) => lines.push(`        ${JSON.stringify(variant)}${i < variants.length - 1 ? "," : ""}`));
    lines.push("      ]");
    lines.push(`    }${index < products.length - 1 ? "," : ""}`);
  });
  lines.push("  ]", "}");
  return `${lines.join("\n")}\n`;
}

async function main() {
  const frame = await fetchRouteData("/collections/all", ROOT_ROUTE);
  const menu = frame ? menuCategories(frame) : [];
  if (!menu.length) throw new Error("The shop's Drinkware menu was not found — its page data may have changed; nothing was written.");
  const tints = frame.colors ?? {};

  // The menu's own collections of drinkware first; then the ones named above. A special edition that an
  // earlier category already holds is left there; a collection the menu spells out keeps the menu's order.
  const categories = menu
    .filter((category) => !COLLECTIONS.some((extra) => extra.handle === category.handle))
    .map((category) => ({ ...category, kind: "drinkware" }));
  for (const extra of COLLECTIONS) {
    const listed = menu.find((category) => category.handle === extra.handle);
    const collection = listed ? { title: listed.title, handles: listed.products } : await fetchCollection(extra.handle);
    const taken = new Set(categories.flatMap((category) => category.products));
    categories.push({
      handle: extra.handle,
      title: collection.title,
      kind: extra.kind,
      products: collection.handles.filter((handle) => !REGIONAL.test(handle) && !(extra.kind === "drinkware" && taken.has(handle))),
    });
  }

  // What a product is follows from the first category that lists it.
  const kinds = new Map();
  for (const category of categories) for (const handle of category.products) if (!kinds.has(handle)) kinds.set(handle, category.kind);

  const pages = [];
  for (const handle of kinds.keys()) {
    const page = await fetchProductPage(handle);
    if (!page) {
      console.log(`- ${handle}: no product page, skipped`);
      continue;
    }
    pages.push({ handle, page });
    await sleep(250);
  }

  const handles = new Set(pages.map((entry) => entry.handle));
  const products = [];
  const sources = [];
  const corrections = [];
  for (const { page, handle } of pages) {
    const product = toProduct(page, handles, tints, kinds.get(handle));
    if (!product.variants.length) {
      console.log(`- ${handle}: nothing with a code and a photo, skipped`);
      continue;
    }
    corrections.push(...undoMarkdowns(product));
    products.push(product);
    sources.push(sourceOf(page, product));
    const inStock = product.variants.filter((variant) => variant.available).length;
    const galleries = product.variants.filter((variant) => variant.gallery).length;
    const tinted = product.variants.filter((variant) => variant.hex).length;
    console.log(
      `+ ${handle} [${product.kind}]: ${product.variants.length} variants (${inStock || "none"} in stock, ${galleries} with a gallery, ${tinted} with a tint) · ${product.optionOrder.join(" / ") || "no option rows"}${product.guide ? ` · guide ${product.guide.split("/").pop()}` : ""}`,
    );
  }

  // A row or a category pointing at a product that was dropped above would lead nowhere.
  const kept = new Set(products.map((product) => product.handle));
  for (const product of products) {
    if (!product.linked) continue;
    product.linked = product.linked
      .map((row) => ({ ...row, products: row.products.filter((item) => kept.has(item.handle)) }))
      .filter((row) => row.products.length > 1);
    if (!product.linked.length) delete product.linked;
  }
  const filled = categories
    .map((category) => ({ ...category, products: category.products.filter((handle) => kept.has(handle)) }))
    .filter((category) => category.products.length > 0);

  const expected = new Set(menu.flatMap((category) => category.products));
  if (products.length < expected.size) throw new Error("Fewer products than the menu lists — the shop's page data may have changed; nothing was written.");

  const catalog = {
    source: ORIGIN,
    syncedAt: new Date().toISOString().slice(0, 10),
    imageBase: IMAGE_BASE,
    categories: filled,
    bestSellers: bestSellers(frame).filter((handle) => kept.has(handle)),
    products,
  };
  writeFileSync(OUTPUT, serialize(catalog));

  // What the pages say, for whoever writes the shop's own texts — beside the site, not in it.
  mkdirSync(SOURCE_DIR, { recursive: true });
  for (const source of sources) writeFileSync(`${SOURCE_DIR}${source.handle}.json`, `${JSON.stringify(source, null, 2)}\n`);
  const help = { url: `${ORIGIN}/pages/faq`, questions: await helpQuestions() };
  writeFileSync(`${SOURCE_DIR}_help.json`, `${JSON.stringify(help, null, 2)}\n`);

  const variants = products.flatMap((product) => product.variants);
  const prices = [...new Set(variants.map((variant) => variant.usd))].sort((a, b) => a - b);
  console.log(`\n${products.length} products, ${variants.length} variants → ${OUTPUT}`);
  for (const category of filled) console.log(`  ${category.title} [${category.handle}, ${category.kind}]: ${category.products.join(", ")}`);
  console.log(`Best sellers: ${catalog.bestSellers.join(", ")}`);
  console.log(`Regular prices (USD): ${prices.join(", ")}`);
  if (corrections.length) console.log(`Markdowns priced back to regular:\n  ${corrections.join("\n  ")}`);

  // Last, so that a database that cannot be reached costs nothing of the above: the snapshot is on disk.
  const { lines, texts } = await intoDatabase(catalog);
  console.log(`\n${lines.join("\n")}`);

  // A text can lie in the database or in the file the site is built with; a product with neither is shown
  // without its texts until one is written.
  const written = existsSync(CONTENT) ? (JSON.parse(readFileSync(CONTENT, "utf8")).products ?? {}) : {};
  const untold = products.filter((product) => !written[product.handle] && !texts.has(product.handle)).map((product) => product.handle);
  console.log(
    untold.length
      ? `\nNo text of the shop's own yet — neither in the database nor in src/data/product-content.json:\n  ${untold.join(", ")}\n` +
          "To be written from .cache/owala/<handle>.json and stored with npm run content:set — the owala-news skill does both."
      : "\nEvery product has its text.",
  );
}

await main();
