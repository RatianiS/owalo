"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Eye, EyeOff, Pencil, Plus, RotateCcw, Tag, Trash2, X } from "lucide-react";
import {
  changeVariants,
  deleteProduct,
  deleteVariants,
  discountProduct,
  editProduct,
  hideProduct,
  keepProduct,
  keepVariants,
  restoreProduct,
  restoreVariants,
  saveVariant,
  soldOutRule,
} from "@/app/admin/products/actions";
import { Discount } from "@/components/price";
import { KIND_LABELS, formatMoney } from "@/lib/admin/format";
import type { ActionResult, AdminCategory, AdminProduct, AdminVariant } from "@/lib/admin/types";
import { COLOR, SIZE } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { MAX_DISCOUNT_PERCENT } from "@/lib/pricing";
import { ProductText } from "./content-editor";
import { ConfirmDialog, Modal } from "./modal";
import { ProductFields, productDraftOf, toProductInput } from "./product-fields";
import { alertBox, buttonClass, card, checkbox, container, focusRing, iconButton, inputClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, Panel, Thumb } from "./ui";
import { useAction } from "./use-action";
import { VariantFields, draftOf, emptyVariant, toVariantInput } from "./variant-fields";

/** What is open over the page. */
type Dialog =
  | { kind: "price" }
  | { kind: "discount" }
  | { kind: "deleteVariants" }
  | { kind: "deleteProduct" }
  | { kind: "details" }
  | { kind: "variant"; variant: AdminVariant | null }
  | null;

/** A number as typed into a field: null for an empty one, NaN for what is no number — the server says why. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

/** "185 ₾" or "185 – 249 ₾" for the variants of a group. */
function priceRange(variants: AdminVariant[]): string | null {
  const prices = variants.flatMap((variant) => variant.gel ?? []);
  if (prices.length === 0) return null;
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? formatMoney(low) : `${low} – ${formatMoney(high)}`;
}

/**
 * A model's page in the panel: what holds for all of it — shown or hidden, a discount, deleted —, and its
 * variants, which are ticked and then changed together: a price, a discount, hidden, deleted.
 */
export function ProductEditor({ product, categories }: { product: AdminProduct; categories: AdminCategory[] }) {
  const router = useRouter();
  const { handle } = product;
  const { pending, error, run, clearError } = useAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());

  const live = useMemo(() => product.variants.filter((variant) => !variant.deleted), [product.variants]);
  const deleted = product.variants.filter((variant) => variant.deleted);
  // A variant that has left the list since it was ticked no longer counts.
  const chosen = live.filter((variant) => ticked.has(variant.id));
  const chosenIds = chosen.map((variant) => variant.id);

  // The variants by what they share beside the colour — a size, a material —, in the catalogue's order.
  const groups = useMemo(() => {
    const byGroup = new Map<string, AdminVariant[]>();
    for (const variant of live) byGroup.set(variant.group, [...(byGroup.get(variant.group) ?? []), variant]);
    return [...byGroup];
  }, [live]);

  const onSite =
    !product.hidden && !product.deleted && !product.gone && live.some((variant) => !variant.hidden && !variant.gone && !variant.pending && variant.gel !== null);
  const waiting = live.filter((variant) => variant.pending).length;
  const ownProduct = product.source === "manual";
  // What a new variant is asked: the model's own options — and, for a product of the shop's, at least a size and a colour.
  const optionNames = ownProduct
    ? [...new Set([SIZE, ...product.optionNames.filter((name) => name !== COLOR), COLOR])]
    : product.optionNames;

  const open = (next: Dialog) => {
    clearError();
    setDialog(next);
  };
  const close = () => setDialog(null);

  /** Runs an action from a dialog and closes the dialog when it went through. */
  const settle = async (action: () => Promise<ActionResult<unknown>>) => {
    const done = await run(action);
    if (done) close();
    return done !== null;
  };

  const tick = (ids: string[], on: boolean) =>
    setTicked((before) => {
      const after = new Set(before);
      for (const id of ids) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });

  return (
    // While the bar of the ticked variants covers the foot of the screen, the page ends that much later.
    <div className={cn("space-y-5", chosen.length > 0 && "pb-36 sm:pb-24")}>
      <Link href="/admin/products" prefetch={false} className={cn("inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline", focusRing)}>
        <ArrowLeft aria-hidden className="size-4" />
        პროდუქტები
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <Thumb path={live[0]?.image ?? null} size={72} />
        {/* Keeps at least 12rem to itself: on a phone the link to the site goes under the name, not beside it. */}
        <div className="min-w-0 flex-[1_1_12rem]">
          <h1 className="text-[26px] leading-tight font-bold text-pretty md:text-[30px]">{product.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate">
            {KIND_LABELS[product.kind]} · {live.length} ვარიანტი
            {ownProduct && <Badge tone="bg-sky-100 text-sky-900">ხელით დამატებული</Badge>}
            {product.hidden && <Badge tone="bg-haze text-slate">დამალული</Badge>}
            {product.discountPercent !== null && <Discount percent={product.discountPercent} />}
          </p>
        </div>
        {onSite && (
          <Link href={`/ka/products/${handle}`} target="_blank" prefetch={false} className={buttonClass("outline")}>
            საიტზე ნახვა
            <ExternalLink aria-hidden className="size-4" />
          </Link>
        )}
      </div>

      {error && !dialog && <ErrorNote>{error}</ErrorNote>}

      {product.deleted && (
        <div className={cn(alertBox, "flex flex-wrap items-center justify-between gap-3")}>
          <p>ეს მოდელი წაშლილია: საიტზე არ ჩანს და სინქრონიზაცია უკან არ დააბრუნებს.</p>
          <Button look="outline" size="sm" disabled={pending} onClick={() => run(() => restoreProduct(handle))}>
            <RotateCcw aria-hidden className="size-4" />
            აღდგენა
          </Button>
        </div>
      )}

      {product.gone && !product.deleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="max-w-prose">
            Owala-ს საიტზე ეს მოდელი აღარ იყიდება, ამიტომ საიტზე არ ჩანს. თუ მაინც ყიდი, დატოვე კატალოგში — ის შენი საკუთარი
            პროდუქტი გახდება და სინქრონიზაცია აღარ შეეხება.
          </p>
          <Button look="outline" size="sm" disabled={pending} onClick={() => run(() => keepProduct(handle))}>
            დატოვე კატალოგში
          </Button>
        </div>
      )}

      {waiting > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <p className="max-w-prose">
            Owala-ზე ამ მოდელს {waiting} ახალი ვარიანტი გამოუჩნდა. საიტზე არ ჩანს, სანამ არ დაადასტურებ.
          </p>
          <Link href="/admin/news" prefetch={false} className={buttonClass("outline", "sm")}>
            Owala-ს სიახლეები
          </Link>
        </div>
      )}

      <Panel title="მოდელი">
        <div className="divide-y divide-line">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div>
              <p className="font-bold">{product.hidden ? "დამალულია" : "საიტზე ჩანს"}</p>
              <p className="text-sm text-slate">
                {product.hidden ? "მოდელი კატალოგშია, მაგრამ საიტზე არ ჩანს." : "დამალული მოდელი კატალოგში რჩება, საიტიდან კი ქრება."}
              </p>
            </div>
            <Button look="quiet" disabled={pending} onClick={() => run(() => hideProduct(handle, !product.hidden))}>
              {product.hidden ? <Eye aria-hidden className="size-4" /> : <EyeOff aria-hidden className="size-4" />}
              {product.hidden ? "საიტზე გამოჩენა" : "დამალვა"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="font-bold">როცა მარაგში არ არის</p>
              <p className="max-w-prose text-sm text-slate">
                ფერი, რომელიც არც Owala-ს აქვს და არც შენს მარაგშია: ჩანდეს წარწერით „ამოწურულია“, თუ საიტიდან დაიმალოს.
              </p>
            </div>
            <label className="block w-full sm:w-72">
              <span className="sr-only">როცა მარაგში არ არის</span>
              <select
                value={product.soldOut ?? ""}
                disabled={pending}
                onChange={(event) => {
                  const rule = event.target.value;
                  void run(() => soldOutRule(handle, rule === "show" || rule === "hide" ? rule : null));
                }}
                className={inputClass}
              >
                <option value="">საერთო წესით — ახლა {product.showSoldOut ? "ჩანს" : "იმალება"}</option>
                <option value="show">ყოველთვის ჩანდეს</option>
                <option value="hide">ამოწურული დაიმალოს</option>
              </select>
            </label>
          </div>

          <ModelDiscount key={product.discountPercent} product={product} pending={pending} run={run} />

          {ownProduct && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="font-bold">სახელი, ტიპი და კატეგორია</p>
                <p className="text-sm text-slate">საკუთარი პროდუქტის მონაცემები ნებისმიერ დროს იცვლება.</p>
              </div>
              <Button look="quiet" disabled={pending} onClick={() => open({ kind: "details" })}>
                <Pencil aria-hidden className="size-4" />
                რედაქტირება
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <p className="font-bold">წაშლა</p>
              <p className="text-sm text-slate">ძველ შეკვეთებში მოდელის სახელი და ფასი მაინც დარჩება.</p>
            </div>
            <Button look="dangerQuiet" disabled={pending || product.deleted} onClick={() => open({ kind: "deleteProduct" })}>
              <Trash2 aria-hidden className="size-4" />
              მოდელის წაშლა
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="ტექსტი" note="რაც საიტზე პროდუქტის გვერდზე წერია">
        <ProductText handle={handle} title={product.title} text={product.text} />
      </Panel>

      <section className={cn(card, "overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold">ვარიანტები</h2>
            <p className="text-sm text-slate">მონიშნე ერთი ან რამდენიმე და შეცვალე ფასი, ფასდაკლება ან ხილვადობა.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {live.length > 0 && (
              <Button look="quiet" size="sm" onClick={() => tick(live.map((variant) => variant.id), chosen.length < live.length)}>
                {chosen.length < live.length ? "ყველას მონიშვნა" : "მონიშვნის მოხსნა"}
              </Button>
            )}
            <Button look="outline" size="sm" disabled={pending} onClick={() => open({ kind: "variant", variant: null })}>
              <Plus aria-hidden className="size-4" />
              ვარიანტის დამატება
            </Button>
          </div>
        </div>

        {live.length === 0 ? (
          <div className="px-4 pb-4 sm:px-6 sm:pb-6">
            <Empty>ამ მოდელს ვარიანტი არ აქვს, ამიტომ საიტზე არ ჩანს. დაამატე ერთი მაინც.</Empty>
          </div>
        ) : (
          groups.map(([group, variants]) => {
            const ids = variants.map((variant) => variant.id);
            const tickedHere = variants.filter((variant) => ticked.has(variant.id)).length;
            const prices = priceRange(variants);
            return (
              <div key={group} className="border-t border-line">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 bg-fog px-4 py-2 sm:px-6">
                  <input
                    type="checkbox"
                    checked={tickedHere === variants.length}
                    ref={(box) => {
                      // Some but not all: the box says so, which only a script can make it do.
                      if (box) box.indeterminate = tickedHere > 0 && tickedHere < variants.length;
                    }}
                    onChange={(event) => tick(ids, event.target.checked)}
                    className={checkbox}
                  />
                  <span className="font-bold">{group || "ყველა ვარიანტი"}</span>
                  <span className="text-sm text-slate">
                    {variants.length} {variants[0].color === null ? "ვარიანტი" : "ფერი"}
                    {prices && <> · {prices}</>}
                  </span>
                </label>
                <ul className="divide-y divide-line">
                  {variants.map((variant) => (
                    <VariantRow
                      key={variant.id}
                      variant={variant}
                      ticked={ticked.has(variant.id)}
                      onTick={(on) => tick([variant.id], on)}
                      onEdit={variant.manual ? () => open({ kind: "variant", variant }) : undefined}
                    />
                  ))}
                </ul>
              </div>
            );
          })
        )}

        {deleted.length > 0 && (
          <details className="border-t border-line">
            <summary className={cn("flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold sm:px-6", focusRing)}>
              წაშლილი ვარიანტები ({deleted.length})
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {deleted.map((variant) => (
                <li key={variant.id} className="flex items-center gap-3 px-4 py-2 sm:px-6">
                  <Thumb path={variant.image} size={40} className="opacity-50" />
                  <span className="min-w-0 flex-1 text-sm text-slate">
                    {[variant.group, variant.color].filter(Boolean).join(" · ") || variant.sku}
                    <span className="block text-xs">{variant.sku}</span>
                  </span>
                  <Button look="outline" size="sm" disabled={pending} onClick={() => run(() => restoreVariants(handle, [variant.id]))}>
                    <RotateCcw aria-hidden className="size-4" />
                    აღდგენა
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {chosen.length > 0 && (
        <div
          role="region"
          aria-label="მონიშნული ვარიანტები"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur"
        >
          <div className={cn(container, "flex flex-wrap items-center gap-x-4 gap-y-2")}>
            <p className="flex items-center gap-1 text-sm font-bold">
              მონიშნულია {chosen.length}
              <button type="button" aria-label="მონიშვნის მოხსნა" onClick={() => setTicked(new Set())} className={iconButton}>
                <X aria-hidden className="size-5" />
              </button>
            </p>
            {/* More buttons than a phone is wide: the row scrolls sideways rather than taking half the screen. */}
            <div className="-mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:justify-end sm:px-0 [&::-webkit-scrollbar]:hidden">
              <Button look="primary" size="sm" disabled={pending} onClick={() => open({ kind: "price" })}>
                ფასი
              </Button>
              <Button look="primary" size="sm" disabled={pending} onClick={() => open({ kind: "discount" })}>
                <Tag aria-hidden className="size-4" />
                ფასდაკლება
              </Button>
              {chosen.some((variant) => !variant.hidden) && (
                <Button size="sm" disabled={pending} onClick={() => run(() => changeVariants(handle, chosenIds, { hidden: true }))}>
                  <EyeOff aria-hidden className="size-4" />
                  დამალვა
                </Button>
              )}
              {chosen.some((variant) => variant.hidden) && (
                <Button size="sm" disabled={pending} onClick={() => run(() => changeVariants(handle, chosenIds, { hidden: false }))}>
                  <Eye aria-hidden className="size-4" />
                  გამოჩენა
                </Button>
              )}
              {chosen.some((variant) => variant.gone) && (
                <Button size="sm" disabled={pending} onClick={() => run(() => keepVariants(handle, chosen.filter((variant) => variant.gone).map((variant) => variant.id)))}>
                  დატოვე კატალოგში
                </Button>
              )}
              <Button look="dangerQuiet" size="sm" disabled={pending} onClick={() => open({ kind: "deleteVariants" })}>
                <Trash2 aria-hidden className="size-4" />
                წაშლა
              </Button>
            </div>
          </div>
        </div>
      )}

      {dialog?.kind === "price" && (
        <PriceDialog
          variants={chosen}
          pending={pending}
          error={error}
          onClose={close}
          onSave={(priceGel) => settle(() => changeVariants(handle, chosenIds, { priceGel }))}
        />
      )}

      {dialog?.kind === "discount" && (
        <DiscountDialog
          variants={chosen}
          modelDiscount={product.discountPercent}
          pending={pending}
          error={error}
          onClose={close}
          onSave={(discountPercent) => settle(() => changeVariants(handle, chosenIds, { discountPercent }))}
        />
      )}

      {dialog?.kind === "deleteVariants" && (
        <ConfirmDialog
          title={`წავშალო ${chosen.length} ვარიანტი?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={close}
          onConfirm={async () => {
            if (await settle(() => deleteVariants(handle, chosenIds))) setTicked(new Set());
          }}
        >
          <p>
            Owala-ს ვარიანტები საიტიდან გაქრება და სინქრონიზაცია მათ უკან არ დააბრუნებს — აღდგენა ამავე გვერდიდან შეიძლება. ხელით
            დამატებული და Owala-ზე აღარ არსებული ვარიანტები სამუდამოდ იშლება.
          </p>
        </ConfirmDialog>
      )}

      {dialog?.kind === "deleteProduct" && (
        <ConfirmDialog
          title={`წავშალო „${product.title}“?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={close}
          onConfirm={async () => {
            const forGood = ownProduct || product.gone;
            // What is gone for good has no page to stay on.
            if ((await settle(() => deleteProduct(handle))) && forGood) router.push("/admin/products");
          }}
        >
          {ownProduct || product.gone ? (
            <p>მოდელი და მისი ყველა ვარიანტი სამუდამოდ წაიშლება.</p>
          ) : (
            <p>მოდელი საიტიდან გაქრება და სინქრონიზაცია მას უკან არ დააბრუნებს. აღდგენა ნებისმიერ დროს შეიძლება.</p>
          )}
        </ConfirmDialog>
      )}

      {dialog?.kind === "details" && (
        <DetailsDialog
          product={product}
          categories={categories}
          pending={pending}
          error={error}
          onClose={close}
          onSave={(input) => settle(() => editProduct(handle, input))}
        />
      )}

      {dialog?.kind === "variant" && (
        <VariantDialog
          variant={dialog.variant}
          names={optionNames}
          suggestions={product.optionValues}
          pending={pending}
          error={error}
          onClose={close}
          onSave={(input) => settle(() => saveVariant(handle, dialog.variant?.id ?? null, input, optionNames))}
        />
      )}
    </div>
  );
}

type RowProps = {
  variant: AdminVariant;
  ticked: boolean;
  onTick: (on: boolean) => void;
  /** For a variant the shop added by hand: opens its form. */
  onEdit?: () => void;
};

/** One variant: the whole row is its tick box's label, so a tap anywhere on it ticks it. */
function VariantRow({ variant, ticked, onTick, onEdit }: RowProps) {
  const offSite = variant.hidden || variant.gone || variant.pending || variant.gel === null;
  const handPriced = variant.priceGel !== null && variant.formulaGel !== null;

  return (
    <li className={cn("flex items-center gap-1 pr-2 sm:pr-4", ticked && "bg-mist")}>
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 sm:pl-6">
        <input type="checkbox" checked={ticked} onChange={(event) => onTick(event.target.checked)} className={checkbox} />
        <Thumb path={variant.image} size={44} className={cn(offSite && "opacity-50")} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("font-bold", offSite && "text-slate")}>{variant.color || variant.group || variant.sku}</span>
            {variant.pending && <Badge tone="bg-sky-100 text-sky-900">ელოდება დადასტურებას</Badge>}
            {variant.hidden && <Badge tone="bg-haze text-slate">დამალული</Badge>}
            {variant.gone && <Badge tone="bg-amber-100 text-amber-900">Owala-ზე აღარ არის</Badge>}
            {variant.manual && <Badge tone="bg-sky-100 text-sky-900">ხელით</Badge>}
            {variant.shelf > 0 && <Badge tone="bg-emerald-100 text-emerald-900">მარაგშია {variant.shelf}</Badge>}
            {/* Out of stock for the site only where the shop has none either (`inStock` in catalog-docs). */}
            {!variant.available && <Badge tone="bg-haze text-slate">{variant.shelf > 0 ? "Owala-ზე ამოწურულია" : "ამოწურულია"}</Badge>}
          </span>
          <span className="block text-xs text-slate">
            {variant.sku}
            {handPriced && <> · ხელით ფასი (ფორმულით {formatMoney(variant.formulaGel ?? 0)})</>}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums">
          {variant.gel === null ? (
            <span className="text-rose-700">ფასი არ აქვს</span>
          ) : variant.regularGel !== null && variant.gel < variant.regularGel ? (
            <>
              <span className="block text-xs text-slate line-through">{formatMoney(variant.regularGel)}</span>
              <span className="font-bold text-crimson">{formatMoney(variant.gel)}</span>
              <span className="block text-xs text-crimson">
                −{variant.discount}%{variant.discountPercent === null && " · მოდელის"}
              </span>
            </>
          ) : (
            <span className="font-bold">{formatMoney(variant.gel)}</span>
          )}
        </span>
      </label>
      {onEdit && (
        <button type="button" aria-label={`${variant.color ?? variant.sku}: რედაქტირება`} title="რედაქტირება" onClick={onEdit} className={iconButton}>
          <Pencil aria-hidden className="size-4" />
        </button>
      )}
    </li>
  );
}

type RunAction = ReturnType<typeof useAction>["run"];

/**
 * The model's own discount: on every variant that has none of its own. Given the discount as its `key`, it
 * starts over when the discount changes — the field then shows what is in force.
 */
function ModelDiscount({ product, pending, run }: { product: AdminProduct; pending: boolean; run: RunAction }) {
  const [typed, setTyped] = useState(product.discountPercent === null ? "" : String(product.discountPercent));
  const percent = typedNumber(typed);

  return (
    <form
      className="flex flex-wrap items-end justify-between gap-3 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (percent !== null) void run(() => discountProduct(product.handle, percent));
      }}
    >
      <div className="min-w-0">
        <p className="font-bold">ფასდაკლება მთელ მოდელზე</p>
        <p className="text-sm text-slate">
          ვრცელდება ყველა ვარიანტზე, რომელსაც საკუთარი ფასდაკლება არ აქვს. საიტზე ძველი ფასი გადახაზული ჩანს.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <label className="relative block w-24">
          <span className="sr-only">ფასდაკლება პროცენტებში</span>
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            inputMode="numeric"
            placeholder="0"
            maxLength={2}
            className={cn(inputClass, "pr-9 text-right tabular-nums")}
          />
          <span aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-slate">
            %
          </span>
        </label>
        <Button type="submit" look="primary" disabled={pending || percent === null || percent === product.discountPercent}>
          შენახვა
        </Button>
        {product.discountPercent !== null && (
          <Button disabled={pending} onClick={() => run(() => discountProduct(product.handle, null))}>
            მოხსნა
          </Button>
        )}
      </div>
    </form>
  );
}

type BulkDialogProps = {
  variants: AdminVariant[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
};

/** A price in lari for the ticked variants — or back to what Owala's dollar price comes to. */
function PriceDialog({ variants, pending, error, onClose, onSave }: BulkDialogProps & { onSave: (priceGel: number | null) => void }) {
  const [typed, setTyped] = useState(() => {
    const prices = new Set(variants.map((variant) => variant.regularGel));
    // One price for all of them: the field starts with it.
    const [only] = prices;
    return prices.size === 1 && only !== null ? String(only) : "";
  });
  const price = typedNumber(typed);
  const resettable = variants.filter((variant) => variant.priceGel !== null && variant.formulaGel !== null).length;

  return (
    <Modal
      title="ფასი"
      text={`ახალი ფასი ${variants.length} მონიშნულ ვარიანტზე. სინქრონიზაცია ხელით დაყენებულ ფასს არ ცვლის.`}
      onClose={onClose}
      onSubmit={() => {
        if (price !== null) onSave(price);
      }}
      footer={
        <>
          {resettable > 0 && (
            <Button disabled={pending} onClick={() => onSave(null)}>
              ფორმულის ფასზე დაბრუნება
            </Button>
          )}
          <Button type="submit" look="primary" disabled={pending || price === null}>
            {pending ? "ინახება…" : "შენახვა"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="ფასი, ₾" hint="მთელი რიცხვი. ეს არის ჩვეულებრივი ფასი — ფასდაკლება მას ზემოდან ედება.">
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            inputMode="numeric"
            autoFocus
            maxLength={7}
            className={cn(inputClass, "tabular-nums")}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}

/** A discount in per cent for the ticked variants — or none of their own, which leaves them the model's. */
function DiscountDialog({
  variants,
  modelDiscount,
  pending,
  error,
  onClose,
  onSave,
}: BulkDialogProps & { modelDiscount: number | null; onSave: (percent: number | null) => void }) {
  const [typed, setTyped] = useState(() => {
    const own = new Set(variants.map((variant) => variant.discountPercent));
    const [only] = own;
    return own.size === 1 && only !== null ? String(only) : "";
  });
  const percent = typedNumber(typed);
  const withOwn = variants.filter((variant) => variant.discountPercent !== null).length;

  return (
    <Modal
      title="ფასდაკლება"
      text={`ფასდაკლება ${variants.length} მონიშნულ ვარიანტზე. საიტზე ძველი ფასი გადახაზული გამოჩნდება.`}
      onClose={onClose}
      onSubmit={() => {
        if (percent !== null) onSave(percent);
      }}
      footer={
        <>
          {withOwn > 0 && (
            <Button disabled={pending} onClick={() => onSave(null)}>
              ფასდაკლების მოხსნა
            </Button>
          )}
          <Button type="submit" look="primary" disabled={pending || percent === null}>
            {pending ? "ინახება…" : "შენახვა"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="ფასდაკლება, %"
          hint={
            modelDiscount === null
              ? `მთელი რიცხვი 1-დან ${MAX_DISCOUNT_PERCENT}-მდე.`
              : `მთელი რიცხვი 1-დან ${MAX_DISCOUNT_PERCENT}-მდე. ვარიანტის საკუთარი ფასდაკლება მოდელისას (−${modelDiscount}%) ანაცვლებს.`
          }
        >
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            inputMode="numeric"
            autoFocus
            maxLength={2}
            className={cn(inputClass, "tabular-nums")}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}

type DetailsDialogProps = {
  product: AdminProduct;
  categories: AdminCategory[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: ReturnType<typeof toProductInput>) => void;
};

/** The name, the type and the categories of a product of the shop's own. */
function DetailsDialog({ product, categories, pending, error, onClose, onSave }: DetailsDialogProps) {
  const [draft, setDraft] = useState(() => productDraftOf(product));

  return (
    <Modal
      title="პროდუქტის რედაქტირება"
      onClose={onClose}
      onSubmit={() => onSave(toProductInput(draft))}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            გაუქმება
          </Button>
          <Button type="submit" look="primary" disabled={pending}>
            {pending ? "ინახება…" : "შენახვა"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ProductFields draft={draft} onChange={setDraft} categories={categories} />
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}

type VariantDialogProps = {
  /** The variant to rewrite; null for a new one. */
  variant: AdminVariant | null;
  names: string[];
  suggestions: Record<string, string[]>;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: ReturnType<typeof toVariantInput>) => void;
};

/** A variant of the shop's own: a new one, or one it added before. */
function VariantDialog({ variant, names, suggestions, pending, error, onClose, onSave }: VariantDialogProps) {
  const [draft, setDraft] = useState(() => {
    if (variant) return draftOf(variant, names);
    const fresh = emptyVariant(names);
    // What the model has only one of — one size, one material — a new colour of it has too.
    for (const name of names) {
      if (name !== COLOR && suggestions[name]?.length === 1) fresh.options[name] = suggestions[name][0];
    }
    return fresh;
  });

  return (
    <Modal
      title={variant ? "ვარიანტის რედაქტირება" : "ვარიანტის დამატება"}
      text={variant ? undefined : "საკუთარი ფერი ან ზომა, რომელიც Owala-ს კატალოგში არ არის. სინქრონიზაცია მას არ შეეხება."}
      onClose={onClose}
      onSubmit={() => onSave(toVariantInput(draft))}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            გაუქმება
          </Button>
          <Button type="submit" look="primary" disabled={pending}>
            {pending ? "ინახება…" : variant ? "შენახვა" : "დამატება"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <VariantFields
          draft={draft}
          onChange={setDraft}
          names={names}
          suggestions={suggestions}
          // A variant taken over from Owala still has the dollar price to fall back on.
          priceHint={variant?.formulaGel != null ? `ცარიელი = Owala-ს ფასი ფორმულით (${formatMoney(variant.formulaGel)}).` : undefined}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
