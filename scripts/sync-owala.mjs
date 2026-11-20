// Mirrors the drinkware catalogue of Owala's US shop (owalalife.com) into
// src/data/owala-catalog.json: the categories of its Drinkware menu, their
// models, the options a visitor can pick there (size / material / style /
// colour), photos, every colour's own tint and regular prices in USD.
//
//   npm run sync:catalog
//
// Sources, all public and all used by Owala's own pages:
// - the data every page shares (the "root" route): the header menu with its
//   categories, and the tints the shop gives each colour;
// - the route data behind every product page (`/products/<handle>.data`) — the
//   variants the US storefront shows, the layout of its option rows and the
//   photo gallery of every colour;
// - the Storefront API, only to list the products of the "Special Edition" collection.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ORIGIN = "https://owalalife.com";
const STOREFRONT_API = `${ORIGIN}/api/unstable/graphql.json`;
const ROOT_ROUTE = "root";
const PRODUCT_ROUTE = "routes/($locale).products.$productHandle";
const IMAGE_BASE = "https://cdn.shopify.com/s/files/1/0439/2537/3087/";
const OUTPUT = fileURLToPath(new URL("../src/data/owala-catalog.json", import.meta.url));

/** The header menu whose collections become the catalogue's categories. */
const MENU = "drinkware";

/** Collections of that menu that are not drinkware. */
const SKIPPED_COLLECTIONS = new Set(["accessories"]);

/** Every product of this collection that has a page and stock joins as a category of its own. */
const SPECIAL_COLLECTION = "special-edition";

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

/** The collections of the Drinkware menu, as the shop orders them: FreeSip® Family, Tumblers, Kids' Products. */
function menuCategories(frame) {
  const menu = (frame.navigationDataWithCollections?.mainLinks ?? []).find((link) => link.drawerKey === MENU);
  return (menu?.subCategories ?? [])
    .flatMap((entry) => entry.collections ?? [])
    .filter((collection) => !SKIPPED_COLLECTIONS.has(collection.handle))
    .map((collection) => ({
      handle: collection.handle,
      title: collection.name,
      products: (collection.products ?? []).map((product) => product.handle),
    }));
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

function toProduct(page, handles, tints) {
  const source = page.product;
  const blocks = page.page?.data?.blocks;
  const galleries = galleryBySku(blocks);
  const lastChance = new Set(page.lastChanceVariantIds ?? []);
  const header = findComponents(blocks, "ProductBuyBox")[0]?.header;
  const product = {
    handle: source.handle,
    // The collection pages are named a little differently than the product itself ("Holiday" → "Holiday Collection").
    title: header?.title?.trim() || source.title,
    optionOrder: optionOrder(blocks, source),
    options: source.options.map((option) => ({ name: option.name, values: option.optionValues.map((value) => value.name) })),
    variants: source.variants.nodes
      .filter((node) => node.sku && imagePath(node.image?.url))
      .map((node) => toVariant(node, galleries, lastChance, tints)),
  };
  const linked = linkedRows(blocks, handles);
  if (linked.length) product.linked = linked;
  return product;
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

  const special = await fetchCollection(SPECIAL_COLLECTION);
  const inMenu = new Set(menu.flatMap((category) => category.products));
  const categories = [
    ...menu,
    {
      handle: SPECIAL_COLLECTION,
      title: special.title,
      products: special.handles.filter((handle) => !inMenu.has(handle) && !REGIONAL.test(handle)),
    },
  ];

  const pages = [];
  for (const handle of new Set(categories.flatMap((category) => category.products))) {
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
  const corrections = [];
  for (const { page, handle } of pages) {
    const product = toProduct(page, handles, tints);
    const inStock = product.variants.filter((variant) => variant.available).length;
    if (!inStock) {
      console.log(`- ${handle}: sold out, skipped`);
      continue;
    }
    corrections.push(...undoMarkdowns(product));
    products.push(product);
    const galleries = product.variants.filter((variant) => variant.gallery).length;
    const tinted = product.variants.filter((variant) => variant.hex).length;
    console.log(
      `+ ${handle}: ${product.variants.length} variants (${inStock} in stock, ${galleries} with a gallery, ${tinted} with a tint) · ${product.optionOrder.join(" / ") || "no option rows"}`,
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

  if (products.length < inMenu.size) throw new Error("Fewer products than the menu lists — the shop's page data may have changed; nothing was written.");

  const catalog = {
    source: ORIGIN,
    syncedAt: new Date().toISOString().slice(0, 10),
    imageBase: IMAGE_BASE,
    categories: filled,
    products,
  };
  writeFileSync(OUTPUT, serialize(catalog));

  const variants = products.flatMap((product) => product.variants);
  const prices = [...new Set(variants.map((variant) => variant.usd))].sort((a, b) => a - b);
  console.log(`\n${products.length} products, ${variants.length} variants → ${OUTPUT}`);
  for (const category of filled) console.log(`  ${category.title} [${category.handle}]: ${category.products.join(", ")}`);
  console.log(`Regular prices (USD): ${prices.join(", ")}`);
  if (corrections.length) console.log(`Markdowns priced back to regular:\n  ${corrections.join("\n  ")}`);
}

await main();
