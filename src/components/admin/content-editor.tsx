"use client";

import { useState } from "react";
import { FileText, Pencil, TriangleAlert } from "lucide-react";
import { saveContent } from "@/app/admin/products/actions";
import type { AdminContent, ContentInput } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { AXES, inchesToCm, type Bilingual, type ProductContent } from "@/lib/content";
import { Modal } from "./modal";
import { focusRing, inputClass, textareaClass } from "./styles";
import { Badge, Button, ErrorNote } from "./ui";
import { useAction } from "./use-action";

// The shop's text about a product, as the admin panel shows and edits it: both languages side by side, as
// they will read on the product's page. Used on a product's own page and on the cards of what is new at Owala.

const LANGUAGES = [
  { locale: "ka", label: "ქართულად" },
  { locale: "en", label: "ინგლისურად" },
] as const;

const AXIS_LABELS: Record<(typeof AXES)[number], string> = { width: "სიგანე", height: "სიმაღლე", depth: "სიღრმე", length: "სიგრძე", diameter: "დიამეტრი" };

/** Where a text lies, as a small mark. */
function SourceMark({ source }: { source: AdminContent["source"] }) {
  if (source === "database") return <Badge tone="bg-emerald-100 text-emerald-900">ბაზაშია</Badge>;
  if (source === "file") return <Badge tone="bg-haze text-slate">საიტის ფაილშია</Badge>;
  return <Badge tone="bg-amber-100 text-amber-900">არ არის დაწერილი</Badge>;
}

/** A product's whole text in one language, in the order the site shows it. */
function TextIn({ content, locale }: { content: ProductContent; locale: keyof Bilingual }) {
  const text = (value: Bilingual) => value[locale];
  const list = (entries: Bilingual[] | undefined, title: string) =>
    entries && entries.length > 0 ? (
      <div>
        <h4 className="text-xs font-bold text-slate">{title}</h4>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {entries.map((entry, index) => (
            <li key={index}>{text(entry)}</li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <div className="space-y-3 text-sm" lang={locale}>
      <p className="font-bold text-pretty">{text(content.tagline)}</p>
      <p className="text-pretty">{text(content.description)}</p>
      {list(content.features, locale === "ka" ? "მახასიათებლები" : "Features")}
      {content.dimensions && content.dimensions.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate">{locale === "ka" ? "ზომები" : "Dimensions"}</h4>
          <ul className="mt-1 space-y-0.5">
            {content.dimensions.map((dimension, index) => (
              <li key={index} className="tabular-nums">
                <span className="font-bold">{text(dimension.label)}</span>:{" "}
                {AXES.filter((axis) => dimension[axis] !== undefined)
                  .map((axis) => `${locale === "ka" ? AXIS_LABELS[axis] : axis} ${inchesToCm(dimension[axis] ?? 0)} ${locale === "ka" ? "სმ" : "cm"}`)
                  .join(" · ")}
              </li>
            ))}
          </ul>
        </div>
      )}
      {content.specs && content.specs.length > 0 && (
        <dl className="space-y-0.5">
          {content.specs.map((row, index) => (
            <div key={index}>
              <dt className="inline font-bold">{text(row.name)}: </dt>
              <dd className="inline">{text(row.value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {list(content.care, locale === "ka" ? "მოვლა" : "Care")}
      {list(content.notes, locale === "ka" ? "შენიშვნები" : "Notes")}
      {content.faq && content.faq.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate">{locale === "ka" ? "ხშირი კითხვები" : "Questions"}</h4>
          <dl className="mt-1 space-y-1.5">
            {content.faq.map((entry, index) => (
              <div key={index}>
                <dt className="font-bold">{text(entry.question)}</dt>
                <dd>{text(entry.answer)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

type ProductTextProps = {
  handle: string;
  title: string;
  text: AdminContent;
  /** Open from the start — on a card where the text is the thing to look at. */
  open?: boolean;
  /** Said where there is no text: why that matters here. */
  missing?: string;
};

/**
 * The shop's text about a product: where it lies, a preview in both languages, and the way to edit it —
 * or, where none is written yet, to write it.
 */
export function ProductText({ handle, title, text, open = false, missing }: ProductTextProps) {
  const [editing, setEditing] = useState(false);
  const { content, source } = text;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <FileText aria-hidden className="size-4 text-steel" />
          <span className="font-bold">აღწერა</span>
          <SourceMark source={source} />
        </p>
        <Button look="quiet" size="sm" onClick={() => setEditing(true)}>
          <Pencil aria-hidden className="size-4" />
          {content ? "რედაქტირება" : "ტექსტის დაწერა"}
        </Button>
      </div>

      {content ? (
        <details open={open} className="group rounded-xl border border-line">
          <summary className={cn("flex min-h-11 cursor-pointer list-none items-center px-4 text-sm font-bold [&::-webkit-details-marker]:hidden", focusRing)}>
            <span className="group-open:hidden">წინასწარი ნახვა — ქართულად და ინგლისურად</span>
            <span className="hidden group-open:inline">წინასწარი ნახვის დაკეცვა</span>
          </summary>
          <div className="grid gap-x-6 gap-y-5 border-t border-line p-4 md:grid-cols-2">
            {LANGUAGES.map(({ locale, label }) => (
              <section key={locale}>
                <h3 className="mb-2 text-xs font-bold tracking-wide text-slate uppercase">{label}</h3>
                <TextIn content={content} locale={locale} />
              </section>
            ))}
          </div>
        </details>
      ) : (
        <p className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            {missing ?? "ამ პროდუქტს აღწერა ჯერ არ აქვს: საიტზე ის აღწერის ბლოკის გარეშე ჩანს."} ტექსტს წერს სქილი owala-news („შეამოწმე Owala-ს
            სიახლეები“), ან შეგიძლია აქვე დაწერო.
          </span>
        </p>
      )}

      {editing && <TextDialog handle={handle} title={title} content={content} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** The lines of a list in one language: one entry a line. */
const linesOf = (entries: Bilingual[] | undefined, locale: keyof Bilingual) => (entries ?? []).map((entry) => entry[locale]).join("\n");

const draftOf = (content: ProductContent | null): ContentInput => ({
  tagline: { ka: content?.tagline.ka ?? "", en: content?.tagline.en ?? "" },
  description: { ka: content?.description.ka ?? "", en: content?.description.en ?? "" },
  features: { ka: linesOf(content?.features, "ka"), en: linesOf(content?.features, "en") },
  care: { ka: linesOf(content?.care, "ka"), en: linesOf(content?.care, "en") },
  notes: { ka: linesOf(content?.notes, "ka"), en: linesOf(content?.notes, "en") },
});

type TextDialogProps = { handle: string; title: string; content: ProductContent | null; onClose: () => void };

/**
 * The form of a product's text: the parts that are plain writing, in both languages. The tables — the
 * dimensions, the specs — and the questions are not here: the script writes those, and saving keeps them.
 */
function TextDialog({ handle, title, content, onClose }: TextDialogProps) {
  const { pending, error, run } = useAction();
  const [draft, setDraft] = useState(() => draftOf(content));
  const set = (field: keyof ContentInput, locale: keyof Bilingual, value: string) => setDraft((before) => ({ ...before, [field]: { ...before[field], [locale]: value } }));
  const kept = [
    content?.dimensions?.length && `ზომების ცხრილი (${content.dimensions.length})`,
    content?.specs?.length && `მონაცემების ცხრილი (${content.specs.length})`,
    content?.faq?.length && `კითხვა-პასუხი (${content.faq.length})`,
  ].filter(Boolean);

  const pair = (field: keyof ContentInput, label: string, rows: number, hint?: string) => (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold">{label}</legend>
      {/* One under the other: the dialog is a phone's width at most. */}
      <div className="grid gap-3">
        {LANGUAGES.map(({ locale, label: language }) => (
          <label key={locale} className="block">
            <span className="mb-1 block text-xs text-slate">{language}</span>
            {rows === 1 ? (
              <input value={draft[field][locale]} onChange={(event) => set(field, locale, event.target.value)} lang={locale} maxLength={200} className={inputClass} />
            ) : (
              <textarea value={draft[field][locale]} onChange={(event) => set(field, locale, event.target.value)} lang={locale} rows={rows} className={textareaClass} />
            )}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-sm text-slate">{hint}</p>}
    </fieldset>
  );

  return (
    <Modal
      title={content ? "ტექსტის რედაქტირება" : "ტექსტის დაწერა"}
      text={title}
      onClose={onClose}
      onSubmit={async () => {
        if (await run(() => saveContent(handle, draft))) onClose();
      }}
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
      <div className="space-y-5">
        {pair("tagline", "მოკლე აღწერა სახელის ქვეშ", 1)}
        {pair("description", "აღწერა", 6, "რა არის და ვისთვისაა — საკუთარი სიტყვებით. გარანტიაზე, დაბრუნებასა და მიწოდებაზე აქ არაფერი იწერება.")}
        {pair("features", "მახასიათებლები", 5, "თითო სტრიქონი ერთი პუნქტია. ორივე ენაზე ერთნაირი რაოდენობის სტრიქონი უნდა იყოს.")}
        {pair("care", "მოვლა", 3, "არასავალდებულო. თითო სტრიქონი ერთი პუნქტია.")}
        {pair("notes", "შენიშვნები", 3, "არასავალდებულო: რას ერგება და რას არა, გამოყენების შეზღუდვები.")}
        {kept.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-bold">უცვლელად რჩება</p>
            <p className="rounded-xl bg-fog px-4 py-3 text-sm text-slate">{kept.join(" · ")} — მათ სკრიპტი წერს (npm run content:set); შენახვა მათ არ ეხება.</p>
          </div>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
