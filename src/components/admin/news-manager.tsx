"use client";

import { useMemo, useState } from "react";
import { Check, ExternalLink, RotateCcw, X } from "lucide-react";
import { approve, reject, restore } from "@/app/admin/news/actions";
import { KIND_LABELS, formatMoney, formatUsd } from "@/lib/admin/format";
import type { AdminCategory, NewsCard, NewsVariant } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { ProductText } from "./content-editor";
import { ConfirmDialog } from "./modal";
import { buttonClass, card as cardLook, checkbox, focusRing, inputSmallClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, PageHeader, Thumb } from "./ui";
import { useAction } from "./use-action";

type NewsManagerProps = {
  /** The models with something that waits for the shop's word. */
  waiting: NewsCard[];
  /** The models with something the shop turned down. */
  rejected: NewsCard[];
  /** The categories a model can be listed in. */
  categories: AdminCategory[];
};

/**
 * What is new at Owala: every new model, and every model with new colours or sizes, as a card — its photos,
 * its text in both languages, its dollar price and what that comes to in lari — to be added to the site, as
 * a whole or colour by colour, or turned down. Nothing here is on the site before it is added.
 */
export function NewsManager({ waiting, rejected, categories }: NewsManagerProps) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Owala-ს სიახლეები"
        text="რაც Owala-ზე გამოჩნდა და შენს მაღაზიაში ჯერ არ არის. საიტზე არაფერი ჩანს, სანამ არ დაამატებ; უარყოფილს სინქრონიზაცია ხელახლა აღარ შემოგთავაზებს."
      />

      {waiting.length === 0 ? (
        <Empty>
          ახალი არაფერია. სიახლეები აქ ჩნდება Owala-სთან სინქრონიზაციის შემდეგ (<code className="text-ink">npm run sync:catalog</code>, ან Claude Code-ში:
          „შეამოწმე Owala-ს სიახლეები“).
        </Empty>
      ) : (
        waiting.map((entry) => <NewsCardView key={entry.handle} card={entry} categories={categories} />)
      )}

      {rejected.length > 0 && <Rejected cards={rejected} />}
    </div>
  );
}

/** A number as typed: null for an empty field, NaN for what is no number. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

/** One model with something new: what it is, its text, where it goes, and its variants with their prices. */
function NewsCardView({ card, categories }: { card: NewsCard; categories: AdminCategory[] }) {
  const { pending, error, run, clearError } = useAction();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  // Prices typed over the formula's, by variant; a variant that has a price set already starts with it.
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(card.pending.flatMap((variant) => (variant.priceGel === null ? [] : [[variant.id, String(variant.priceGel)]]))),
  );
  const [forAll, setForAll] = useState("");
  const [listed, setListed] = useState<string[]>(card.categories ?? card.owalaCategories);
  const [rejecting, setRejecting] = useState(false);

  // The variants by what they share beside the colour — a size, a material —, in the catalogue's order.
  const groups = useMemo(() => {
    const byGroup = new Map<string, NewsVariant[]>();
    for (const variant of card.pending) byGroup.set(variant.group, [...(byGroup.get(variant.group) ?? []), variant]);
    return [...byGroup];
  }, [card.pending]);

  // A variant that has left the card since it was ticked no longer counts.
  const chosen = card.pending.filter((variant) => ticked.has(variant.id));
  // With nothing ticked, the buttons are about all of it.
  const targets = chosen.length > 0 ? chosen : card.pending;
  const whole = chosen.length === 0 || chosen.length === card.pending.length;

  const tick = (ids: string[], on: boolean) =>
    setTicked((before) => {
      const after = new Set(before);
      for (const id of ids) {
        if (on) after.add(id);
        else after.delete(id);
      }
      return after;
    });

  const add = () => {
    const typed: Record<string, number> = {};
    for (const variant of targets) {
      const price = typedNumber(prices[variant.id] ?? "");
      // What is no number goes to the server as it is: it says why.
      if (price !== null) typed[variant.id] = price;
    }
    void run(() =>
      approve({
        handle: card.handle,
        variantIds: whole ? null : chosen.map((variant) => variant.id),
        prices: typed,
        // Where a new model is listed is decided with it; new colours go where their model is.
        categories: card.isNew ? listed : null,
      }),
    );
  };

  const what = card.isNew ? "მოდელი" : "ფერები";

  return (
    <section className={cn(cardLook, "overflow-hidden", pending && "opacity-70")}>
      <div className="flex flex-wrap items-start gap-4 p-4 sm:p-6">
        <Thumb path={card.image} size={88} />
        <div className="min-w-0 flex-[1_1_12rem]">
          <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xl leading-tight font-bold text-pretty">
            {card.title}
            {card.isNew ? <Badge tone="bg-violet-100 text-violet-900">ახალი მოდელი</Badge> : <Badge tone="bg-sky-100 text-sky-900">ახალი ვარიანტები</Badge>}
          </h2>
          <p className="mt-1 text-sm text-slate">
            {KIND_LABELS[card.kind]} · {card.pending.length} ვარიანტი
            {card.colors > 0 && <> · {card.colors} ფერი</>}
            {!card.isNew && <> · მაღაზიაში უკვე არის {card.inShop}</>}
          </p>
          {card.sizes.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {card.sizes.map((size) => (
                <li key={size} className="rounded-full bg-fog px-2.5 py-1 text-xs whitespace-nowrap">
                  {size}
                </li>
              ))}
            </ul>
          )}
        </div>
        <a
          href={`https://owalalife.com/products/${card.handle}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("outline", "sm")}
        >
          Owala-ზე ნახვა
          <ExternalLink aria-hidden className="size-4" />
        </a>
      </div>

      {card.gallery.length > 0 && (
        <ul aria-label="ფოტოები" className="flex gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:thin] sm:px-6">
          {card.gallery.map((photo) => (
            <li key={photo} className="shrink-0">
              <Thumb path={photo} size={96} />
            </li>
          ))}
        </ul>
      )}

      <div className="border-t border-line p-4 sm:p-6">
        {card.isNew ? (
          <ProductText
            handle={card.handle}
            title={card.title}
            text={card.text}
            open
            missing="ამ მოდელს აღწერა ჯერ არ აქვს. დამატება მაინც შეგიძლია — საიტზე ის აღწერის ბლოკის გარეშე გამოჩნდება, სანამ ტექსტი არ დაიწერება."
          />
        ) : (
          <ProductText handle={card.handle} title={card.title} text={card.text} missing="მოდელს აღწერა არ აქვს." />
        )}
        {!card.isNew && card.text.content && <p className="mt-2 text-sm text-slate">აღწერა მოდელისაა: ახალ ფერს ან ზომას ცალკე ტექსტი არ სჭირდება.</p>}
      </div>

      {card.isNew && categories.length > 0 && (
        <fieldset className="border-t border-line p-4 sm:p-6">
          <legend className="float-left mb-2 w-full text-sm font-bold">კატეგორია</legend>
          <div className="clear-both flex flex-wrap gap-2">
            {categories.map((category) => {
              const on = listed.includes(category.handle);
              return (
                <button
                  key={category.handle}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setListed(on ? listed.filter((handle) => handle !== category.handle) : [...listed, category.handle])}
                  className={cn(
                    "inline-flex min-h-10 cursor-pointer items-center rounded-full px-4 text-sm font-bold transition-colors",
                    on ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                    focusRing,
                  )}
                >
                  {category.title}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-slate">
            Owala-ს მენიუში:{" "}
            {card.owalaCategories.length > 0
              ? card.owalaCategories.map((handle) => categories.find((category) => category.handle === handle)?.title ?? handle).join(", ")
              : "არცერთ კატეგორიაში"}
            . {listed.length === 0 && "კატეგორიის გარეშე მოდელი მხოლოდ „ყველა პროდუქტში“ და ძიებაში გამოჩნდება."}
          </p>
        </fieldset>
      )}

      <div className="border-t border-line">
        <div className="flex flex-wrap items-end justify-between gap-3 p-4 sm:px-6">
          <div>
            <h3 className="font-bold">ვარიანტები და ფასები</h3>
            <p className="text-sm text-slate">ცარიელი ველი = ფასი ფორმულით. რასაც ჩაწერ, ხელით დაყენებულ ფასად შეინახება.</p>
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPrices((before) => ({ ...before, ...Object.fromEntries(targets.map((variant) => [variant.id, forAll.trim()])) }));
            }}
          >
            <label className="relative block w-28">
              <span className="sr-only">{chosen.length > 0 ? "ფასი მონიშნულებზე" : "ფასი ყველა ვარიანტზე"}</span>
              <input
                value={forAll}
                onChange={(event) => setForAll(event.target.value)}
                inputMode="numeric"
                placeholder="ფასი"
                maxLength={6}
                className={cn(inputSmallClass, "pr-7 text-right tabular-nums")}
              />
              <span aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate">
                ₾
              </span>
            </label>
            <Button type="submit" size="sm">
              {chosen.length > 0 ? `მონიშნულ ${chosen.length}-ზე` : "ყველაზე"}
            </Button>
          </form>
        </div>

        {groups.map(([group, variants]) => {
          const ids = variants.map((variant) => variant.id);
          const tickedHere = variants.filter((variant) => ticked.has(variant.id)).length;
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
                </span>
              </label>
              <ul className="divide-y divide-line">
                {variants.map((variant) => (
                  <li key={variant.id} className={cn("flex items-center gap-2 pr-4 sm:pr-6", ticked.has(variant.id) && "bg-mist")}>
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4 sm:pl-6">
                      <input type="checkbox" checked={ticked.has(variant.id)} onChange={(event) => tick([variant.id], event.target.checked)} className={checkbox} />
                      <Thumb path={variant.image} size={48} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-bold">{variant.color || variant.group || variant.sku}</span>
                          {variant.hex && <span aria-hidden className="size-3 rounded-full border border-line" style={{ backgroundColor: variant.hex }} />}
                          {!variant.available && <Badge tone="bg-haze text-slate">Owala-ზე ამოწურულია</Badge>}
                        </span>
                        <span className="block text-xs text-slate tabular-nums">
                          {variant.sku}
                          {variant.usd !== null && <> · {formatUsd(variant.usd)}</>}
                          {variant.formulaGel !== null && <> · ფორმულით {formatMoney(variant.formulaGel)}</>}
                        </span>
                      </span>
                    </label>
                    <label className="relative block w-24 shrink-0">
                      <span className="sr-only">{variant.label}: ფასი ლარში</span>
                      <input
                        value={prices[variant.id] ?? ""}
                        onChange={(event) => setPrices((before) => ({ ...before, [variant.id]: event.target.value }))}
                        inputMode="numeric"
                        placeholder={variant.formulaGel === null ? "" : String(variant.formulaGel)}
                        maxLength={6}
                        className={cn(inputSmallClass, "pr-7 text-right tabular-nums")}
                      />
                      <span aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate">
                        ₾
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:px-6">
        <p className="text-sm text-slate">{chosen.length > 0 ? `მონიშნულია ${chosen.length} / ${card.pending.length}` : "მონიშნე ფერები, თუ მხოლოდ ნაწილი გინდა."}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            look="dangerQuiet"
            disabled={pending}
            onClick={() => {
              clearError();
              setRejecting(true);
            }}
          >
            <X aria-hidden className="size-4" />
            {whole ? "უარყოფა" : `მონიშნულის უარყოფა (${chosen.length})`}
          </Button>
          <Button look="primary" disabled={pending} onClick={add}>
            <Check aria-hidden className="size-4" />
            {pending ? "ემატება…" : whole ? "დამატება საიტზე" : `მონიშნულის დამატება საიტზე (${chosen.length})`}
          </Button>
        </div>
        {error && !rejecting && (
          <div className="w-full">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>

      {rejecting && (
        <ConfirmDialog
          title={whole ? `უარვყო „${card.title}“?` : `უარვყო ${chosen.length} ვარიანტი?`}
          confirmLabel="უარყოფა"
          pending={pending}
          error={error}
          onClose={() => setRejecting(false)}
          onConfirm={async () => {
            if (!(await run(() => reject(card.handle, whole ? null : chosen.map((variant) => variant.id))))) return;
            setRejecting(false);
            setTicked(new Set());
          }}
        >
          {whole && card.isNew ? (
            <p>მოდელი საიტზე არ გამოჩნდება და სინქრონიზაცია მას აღარ შემოგთავაზებს — არც მის ახალ ფერებს. დაბრუნება ქვემოთ, სიიდან „უარყოფილი“ შეიძლება.</p>
          ) : (
            <p>
              ეს {what} საიტზე არ გამოჩნდება და სინქრონიზაცია ხელახლა აღარ შემოგთავაზებს. დაბრუნება ქვემოთ, სიიდან „უარყოფილი“ შეიძლება.
            </p>
          )}
        </ConfirmDialog>
      )}
    </section>
  );
}

/** What the shop turned down, to look over and to put back. */
function Rejected({ cards }: { cards: NewsCard[] }) {
  const { pending, error, run } = useAction();
  const [busy, setBusy] = useState<string | null>(null);

  return (
    <details className={cn(cardLook, "group")}>
      <summary className={cn("flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 text-sm font-bold sm:px-6 [&::-webkit-details-marker]:hidden", focusRing)}>
        უარყოფილი ({cards.length})
        <span className="font-normal text-slate group-open:hidden">— გახსენი, თუ რამის დაბრუნება გინდა</span>
      </summary>
      <ul className="divide-y divide-line border-t border-line">
        {cards.map((entry) => (
          <li key={entry.handle} className={cn("flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6", pending && busy === entry.handle && "opacity-60")}>
            <Thumb path={entry.image} size={44} className="opacity-60" />
            <p className="min-w-40 flex-1 text-sm">
              <span className="font-bold">{entry.title}</span>
              <span className="block text-xs text-slate">
                {entry.rejected
                  ? "მთელი მოდელი"
                  : `${entry.rejectedVariants.length} ვარიანტი: ${entry.rejectedVariants
                      .slice(0, 6)
                      .map((variant) => variant.label)
                      .join(", ")}${entry.rejectedVariants.length > 6 ? "…" : ""}`}
              </span>
            </p>
            <Button
              look="outline"
              size="sm"
              disabled={pending}
              onClick={async () => {
                setBusy(entry.handle);
                await run(() => restore(entry.handle, entry.rejected ? null : entry.rejectedVariants.map((variant) => variant.id)));
                setBusy(null);
              }}
            >
              <RotateCcw aria-hidden className="size-4" />
              დაბრუნება სიახლეებში
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <div className="px-4 pb-4 sm:px-6">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
    </details>
  );
}
