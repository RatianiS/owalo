"use server";

import { getSession } from "@/lib/admin/auth";
import { saveText } from "@/lib/admin/content";
import { asAdmin, fail, hexColor, imageAddress, slug, strings, text, whole } from "@/lib/admin/input";
import { applyPrices } from "@/lib/admin/prices";
import * as store from "@/lib/admin/products";
import { refreshCatalog } from "@/lib/admin/revalidate";
import type { ActionResult, ContentInput, ProductInput, VariantInput, VariantPatch } from "@/lib/admin/types";
import { DRINKS, type Drinks, type ProductKind, type Selection } from "@/lib/catalog";
import { SOLD_OUT_RULES, type SoldOutRule } from "@/lib/catalog-docs";
import { MAX_DISCOUNT_PERCENT } from "@/lib/pricing";

// What the products screens do. Each action checks the session (`asAdmin`), reads what the browser sent as
// if a stranger had sent it, changes the database, and ends by making the site show the change at once.

const NOT_FOUND = "პროდუქტი ვერ მოიძებნა — შესაძლოა უკვე წაშლილია. განაახლე გვერდი.";
const MAX_PRICE = 100_000;
const KINDS: readonly ProductKind[] = ["drinkware", "bag", "accessory"];

/** A product's handle as the catalogue writes them — or null for anything else. */
function handleOf(value: unknown): string | null {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,80}$/.test(value) ? value : null;
}

/** The ids of the chosen variants — or null where the list is empty, too long, or holds what no id looks like. */
function idsOf(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 1000) return null;
  return value.every((id) => typeof id === "string" && /^[\w-]{1,40}$/.test(id)) ? [...new Set(value as string[])] : null;
}

/** Ends an action that changed the catalogue: the site forgets what it knew, or the change was to nothing. */
function done(found: boolean): ActionResult {
  if (!found) return fail(NOT_FOUND);
  refreshCatalog();
  return { ok: true };
}

export async function hideProduct(handle: string, hidden: boolean): Promise<ActionResult> {
  return asAdmin("hide product", async () => {
    const product = handleOf(handle);
    if (!product || typeof hidden !== "boolean") return fail(NOT_FOUND);
    return done(await store.setProductHidden(product, hidden));
  });
}

/** `percent` null takes the model's discount away. */
export async function discountProduct(handle: string, percent: number | null): Promise<ActionResult> {
  return asAdmin("discount product", async () => {
    const product = handleOf(handle);
    if (!product) return fail(NOT_FOUND);
    const discount = percent === null ? null : whole(percent, 1, MAX_DISCOUNT_PERCENT);
    if (percent !== null && discount === null) return fail(`ფასდაკლება უნდა იყოს მთელი რიცხვი 1-დან ${MAX_DISCOUNT_PERCENT}-მდე.`);
    return done(await store.setProductDiscount(product, discount));
  });
}

/**
 * The model's own rule for its variants that are out of stock: "show" keeps them on the site as sold out,
 * "hide" takes them off it; null leaves it to the shop's setting again.
 */
export async function soldOutRule(handle: string, rule: SoldOutRule | null): Promise<ActionResult> {
  return asAdmin("sold-out rule", async () => {
    const product = handleOf(handle);
    if (!product || (rule !== null && !SOLD_OUT_RULES.includes(rule))) return fail(NOT_FOUND);
    return done(await store.setSoldOutRule(product, rule));
  });
}

export async function deleteProduct(handle: string): Promise<ActionResult> {
  return asAdmin("delete product", async () => {
    const product = handleOf(handle);
    return done(product !== null && (await store.removeProduct(product)) !== null);
  });
}

export async function restoreProduct(handle: string): Promise<ActionResult> {
  return asAdmin("restore product", async () => {
    const product = handleOf(handle);
    return done(product !== null && (await store.restoreProduct(product)));
  });
}

/** Takes a model Owala no longer sells over as the shop's own, so that it stays on the site. */
export async function keepProduct(handle: string): Promise<ActionResult> {
  return asAdmin("keep product", async () => {
    const product = handleOf(handle);
    return done(product !== null && (await store.detachProduct(product)));
  });
}

/** Sets a price, a discount or "hidden" on the chosen variants; null takes a price or a discount away. */
export async function changeVariants(handle: string, ids: string[], patch: VariantPatch): Promise<ActionResult> {
  return asAdmin("change variants", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(ids);
    if (!product || !chosen) return fail("აირჩიე მინიმუმ ერთი ვარიანტი.");

    const change: VariantPatch = {};
    if (patch?.priceGel !== undefined) {
      const price = patch.priceGel === null ? null : whole(patch.priceGel, 1, MAX_PRICE);
      if (patch.priceGel !== null && price === null) return fail("ფასი უნდა იყოს მთელი რიცხვი ლარში, მინიმუმ 1.");
      change.priceGel = price;
    }
    if (patch?.discountPercent !== undefined) {
      const discount = patch.discountPercent === null ? null : whole(patch.discountPercent, 1, MAX_DISCOUNT_PERCENT);
      if (patch.discountPercent !== null && discount === null) return fail(`ფასდაკლება უნდა იყოს მთელი რიცხვი 1-დან ${MAX_DISCOUNT_PERCENT}-მდე.`);
      change.discountPercent = discount;
    }
    if (typeof patch?.hidden === "boolean") change.hidden = patch.hidden;
    if (typeof patch?.available === "boolean") change.available = patch.available;
    if (Object.keys(change).length === 0) return fail("შესაცვლელი არაფერია.");

    // A price goes the way every change of prices goes — through the history of the prices screen, from
    // where it can be taken back.
    const { priceGel, ...rest } = change;
    if (priceGel !== undefined) {
      const session = await getSession();
      await applyPrices(
        chosen.map((variantId) => ({ handle: product, variantId, priceGel })),
        priceGel === null ? { kind: "formula" } : { kind: "exact", value: priceGel },
        session?.username ?? "",
      );
      if (Object.keys(rest).length === 0) {
        refreshCatalog();
        return { ok: true };
      }
    }
    return done(await store.patchVariants(product, chosen, rest));
  });
}

export async function deleteVariants(handle: string, ids: string[]): Promise<ActionResult> {
  return asAdmin("delete variants", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(ids);
    if (!product || !chosen) return fail("აირჩიე მინიმუმ ერთი ვარიანტი.");
    return done(await store.removeVariants(product, chosen));
  });
}

export async function restoreVariants(handle: string, ids: string[]): Promise<ActionResult> {
  return asAdmin("restore variants", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(ids);
    if (!product || !chosen) return fail("აირჩიე მინიმუმ ერთი ვარიანტი.");
    return done(await store.restoreVariants(product, chosen));
  });
}

/** Takes variants Owala no longer sells over as the shop's own. */
export async function keepVariants(handle: string, ids: string[]): Promise<ActionResult> {
  return asAdmin("keep variants", async () => {
    const product = handleOf(handle);
    const chosen = idsOf(ids);
    if (!product || !chosen) return fail("აირჩიე მინიმუმ ერთი ვარიანტი.");
    return done(await store.detachVariants(product, chosen));
  });
}

// ── what the shop adds by hand ───────────────────────────────────────────────────────────────────────────

function readProduct(input: ProductInput): ProductInput | string {
  const title = text(input?.title, 80);
  if (title.length < 2) return "მიუთითე პროდუქტის სახელი.";
  if (!KINDS.includes(input?.kind)) return "აირჩიე პროდუქტის ტიპი.";
  const drinks: Drinks | null = input.kind === "drinkware" ? (DRINKS.find((kind) => kind === input.drinks) ?? "cold") : null;
  const categories = strings(input?.categories, 12, 60).filter((handle) => /^[a-z0-9-]+$/.test(handle));
  return { title, kind: input.kind, drinks, categories };
}

function readVariant(input: VariantInput, priceRequired: boolean): VariantInput | string {
  const options: Selection = {};
  const given = typeof input?.options === "object" && input.options !== null ? Object.entries(input.options) : [];
  for (const [name, value] of given.slice(0, 8)) {
    // Option names are Owala's own words — "Size", "Color"; the form never sends another kind.
    if (!/^[A-Za-z][A-Za-z ]{0,29}$/.test(name)) return "ვარიანტის პარამეტრი არასწორია.";
    const chosen = text(value, 60);
    if (chosen) options[name] = chosen;
  }

  const sku = text(input?.sku, 40);
  if (sku && !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sku)) return "კოდში დასაშვებია ლათინური ასოები, ციფრები, წერტილი, ტირე და ქვედა ტირე.";

  const priceGel = input?.priceGel === null || input?.priceGel === undefined ? null : whole(input.priceGel, 1, MAX_PRICE);
  if (input?.priceGel !== null && input?.priceGel !== undefined && priceGel === null) return "ფასი უნდა იყოს მთელი რიცხვი ლარში, მინიმუმ 1.";
  if (priceRequired && priceGel === null) return "მიუთითე ფასი ლარში.";

  const image = imageAddress(input?.image);
  if (!image) return "მიუთითე ფოტოს ბმული — უნდა იწყებოდეს https://-ით.";

  return { options, sku, priceGel, image, hex: hexColor(input?.hex), available: input?.available !== false };
}

const problems: Record<store.VariantProblem, string> = {
  codeTaken: "ეს კოდი უკვე აქვს კატალოგის სხვა პროდუქტს. აირჩიე სხვა, ან დატოვე ცარიელი — კოდს თავად შევარჩევ.",
  notFound: NOT_FOUND,
};

/** Adds a product of the shop's own with its first variant, and hands back the handle it got. */
export async function createProduct(input: ProductInput, first: VariantInput): Promise<ActionResult<{ handle: string }>> {
  return asAdmin("create product", async () => {
    const product = readProduct(input);
    if (typeof product === "string") return fail(product);
    const variant = readVariant(first, true);
    if (typeof variant === "string") return fail(variant);

    // A name in letters no address can be made of still gets one; "new" is the address of the form itself.
    const made = slug(product.title);
    const handle = !made || made === "new" ? `product-${Date.now().toString(36)}` : made;
    const created = await store.createProduct(handle, product, variant);
    if (typeof created === "string") return fail(problems[created]);
    refreshCatalog();
    return { ok: true, data: created };
  });
}

/** The name, the kind and the categories of a product the shop added by hand. */
export async function editProduct(handle: string, input: ProductInput): Promise<ActionResult> {
  return asAdmin("edit product", async () => {
    const which = handleOf(handle);
    const product = readProduct(input);
    if (typeof product === "string") return fail(product);
    return done(which !== null && (await store.updateProductDetails(which, product)));
  });
}

/**
 * Adds a variant of the shop's own to a model (`id` null) or rewrites one it added before. `names` are the
 * model's option names in their order, so that the new variant lines up with the others.
 */
export async function saveVariant(handle: string, id: string | null, input: VariantInput, names: string[]): Promise<ActionResult<{ id: string }>> {
  return asAdmin("save variant", async () => {
    const product = handleOf(handle);
    if (!product) return fail(NOT_FOUND);
    // Rewriting, a variant with Owala's dollar price behind it may leave the price to the formula.
    const variant = readVariant(input, id === null);
    if (typeof variant === "string") return fail(variant);
    const order = strings(names, 8, 30);

    const saved =
      id === null
        ? await store.addVariant(product, variant, order)
        : idsOf([id])
          ? await store.updateVariant(product, id, variant, order)
          : "notFound";
    if (typeof saved === "string") return fail(problems[saved]);
    refreshCatalog();
    return { ok: true, data: saved };
  });
}

// ── the shop's text about a product ──────────────────────────────────────────────────────────────────────

const LIST_NAMES = { features: "მახასიათებლები", care: "მოვლა", notes: "შენიშვნები" } as const;

/** Both languages of a text as typed: strings, cut off at a length no text of the shop's comes near. */
function bothLanguages(value: unknown, max: number): { ka: string; en: string } {
  const given = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const one = (entry: unknown) => (typeof entry === "string" ? entry.slice(0, max) : "");
  return { ka: one(given.ka), en: one(given.en) };
}

/**
 * Saves what the panel edits of a product's text — the line under its name, its description, and its lists
 * of features, care and notes, in both languages — into the database. The site shows it at once.
 */
export async function saveContent(handle: string, input: ContentInput): Promise<ActionResult> {
  return asAdmin("save text", async () => {
    const product = handleOf(handle);
    if (!product) return fail(NOT_FOUND);

    const typed: ContentInput = {
      tagline: bothLanguages(input?.tagline, 400),
      description: bothLanguages(input?.description, 5000),
      features: bothLanguages(input?.features, 20_000),
      care: bothLanguages(input?.care, 20_000),
      notes: bothLanguages(input?.notes, 20_000),
    };
    for (const [name, label] of [["tagline", "მოკლე აღწერა სახელის ქვეშ"], ["description", "აღწერა"]] as const) {
      if (!typed[name].ka.trim() || !typed[name].en.trim()) return fail(`შეავსე „${label}“ ორივე ენაზე.`);
    }

    const saved = await saveText(product, typed);
    if (saved === true) {
      refreshCatalog();
      return { ok: true };
    }
    if (saved.kind === "notFound") return fail(NOT_FOUND);
    if (saved.kind === "lines") return fail(`„${LIST_NAMES[saved.list]}“: ქართულად და ინგლისურად ერთნაირი რაოდენობის სტრიქონი უნდა იყოს — თითო სტრიქონი ერთი პუნქტია.`);
    return fail(saved.problem.problem === "tooLong" ? "ტექსტი ძალიან გრძელია. შეამოკლე და სცადე თავიდან." : `ტექსტი ვერ შეინახა (${saved.problem.path}). შეამოწმე, რომ ყველა ველი ორივე ენაზეა შევსებული.`);
  });
}
