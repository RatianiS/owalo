"use client";

import { useMemo, useState } from "react";
import { Minus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { deleteExpense, saveExpense } from "@/app/admin/finance/actions";
import { EXPENSE_LABELS, EXPENSE_STYLES, formatDay, formatMoney, formatMonth, monthOf } from "@/lib/admin/format";
import type { AdminExpense, ExpenseInput, ShelfItem } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/stock";
import { ConfirmDialog, Modal } from "./modal";
import { card, checkbox, focusRing, iconButton, inputClass, textareaClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, PageHeader, Thumb } from "./ui";
import { useAction } from "./use-action";

/** How many of the shop's variants a search of the loss form shows at once. */
const SHOWN = 8;

const round = (value: number) => Math.round(value * 100) / 100;

/** A number as typed: null for an empty field, NaN for what is no number. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

type ExpensesManagerProps = {
  /** The expenses, newest first. */
  expenses: AdminExpense[];
  /** What the shop has pieces of to lose. */
  shelf: ShelfItem[];
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/**
 * The expenses screen: what the shop spent beside its purchases, month by month — to write down, to change
 * and to delete. A loss can be a loss of stock: it then names the product and the pieces, and takes them off
 * the shelf.
 */
export function ExpensesManager({ expenses, shelf, today }: ExpensesManagerProps) {
  const [category, setCategory] = useState<ExpenseCategory | "all">("all");
  const [editing, setEditing] = useState<AdminExpense | "new" | null>(null);
  const [removing, setRemoving] = useState<AdminExpense | null>(null);
  const { pending, error, run, clearError } = useAction();

  const sums = useMemo(() => {
    const byCategory = new Map<ExpenseCategory, { count: number; amountGel: number }>();
    for (const expense of expenses) {
      const entry = byCategory.get(expense.category) ?? { count: 0, amountGel: 0 };
      entry.count += 1;
      entry.amountGel = round(entry.amountGel + expense.amountGel);
      byCategory.set(expense.category, entry);
    }
    return byCategory;
  }, [expenses]);
  // A category whose last expense was deleted falls back to all of them.
  const active = category !== "all" && sums.has(category) ? category : "all";
  const found = expenses.filter((expense) => active === "all" || expense.category === active);
  const total = round(found.reduce((sum, expense) => sum + expense.amountGel, 0));

  // The expenses by month, newest month first; they come sorted by day already.
  const months = useMemo(() => {
    const byMonth = new Map<string, AdminExpense[]>();
    for (const expense of found) byMonth.set(monthOf(expense.date), [...(byMonth.get(monthOf(expense.date)) ?? []), expense]);
    return [...byMonth];
  }, [found]);

  const open = (next: AdminExpense | "new") => {
    clearError();
    setEditing(next);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="ხარჯები"
        text="რაც შესყიდვების გარდა დაიხარჯა: რეკლამა, გაუთვალისწინებელი, ზარალი, მიტანა. შესყიდვის ტრანსპორტი, საბაჟო და დღგ აქ არ იწერება — ისინი თვითღირებულებაშია; ხელფასები კი ცალკეა, „ხელფასებში“."
      >
        <Button look="primary" onClick={() => open("new")}>
          <Plus aria-hidden className="size-4" />
          ხარჯის ჩაწერა
        </Button>
      </PageHeader>

      {expenses.length > 0 && (
        <div role="group" aria-label="კატეგორია" className="flex flex-wrap gap-2">
          {(["all", ...EXPENSE_CATEGORIES.filter((entry) => sums.has(entry))] as const).map((entry) => (
            <button
              key={entry}
              type="button"
              aria-pressed={entry === active}
              onClick={() => setCategory(entry)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors",
                entry === active ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
                focusRing,
              )}
            >
              {entry === "all" ? "ყველა" : EXPENSE_LABELS[entry]}
              <span className={cn("tabular-nums", entry === active ? "text-white/70" : "text-slate")}>
                {entry === "all" ? expenses.length : sums.get(entry)?.count}
              </span>
            </button>
          ))}
          <p className="ml-auto self-center text-sm tabular-nums">
            სულ <span className="font-bold">{formatMoney(total)}</span>
          </p>
        </div>
      )}

      {error && !editing && !removing && <ErrorNote>{error}</ErrorNote>}

      {expenses.length === 0 ? (
        <Empty>ჯერ არცერთი ხარჯი არ არის ჩაწერილი.</Empty>
      ) : (
        months.map(([month, entries]) => (
          <section key={month} className={cn(card, "overflow-hidden")}>
            <h2 className="flex items-baseline justify-between gap-3 bg-fog px-4 py-2.5 sm:px-5">
              <span className="font-bold">{formatMonth(month)}</span>
              <span className="text-sm font-bold tabular-nums">{formatMoney(round(entries.reduce((sum, expense) => sum + expense.amountGel, 0)))}</span>
            </h2>
            <ul className="divide-y divide-line">
              {entries.map((expense) => (
                <li key={expense.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  {expense.stock && <Thumb path={expense.stock.image} size={40} />}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge tone={EXPENSE_STYLES[expense.category]}>{EXPENSE_LABELS[expense.category]}</Badge>
                      <span className="text-xs text-slate tabular-nums">{formatDay(expense.date)}</span>
                    </p>
                    {expense.stock && (
                      <p className="mt-1 text-sm">
                        <span className="font-bold">{expense.stock.title}</span>
                        {expense.stock.label && <span className="text-slate"> · {expense.stock.label}</span>}
                        <span className="text-slate"> · {expense.stock.quantity} ც. მარაგიდან</span>
                      </p>
                    )}
                    {expense.note && <p className="mt-1 text-sm whitespace-pre-line text-slate">{expense.note}</p>}
                  </div>
                  <p className="shrink-0 font-bold tabular-nums">{formatMoney(expense.amountGel)}</p>
                  <div className="flex shrink-0 items-center">
                    <button type="button" disabled={pending} aria-label="რედაქტირება" title="რედაქტირება" onClick={() => open(expense)} className={iconButton}>
                      <Pencil aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label="წაშლა"
                      title="წაშლა"
                      onClick={() => {
                        clearError();
                        setRemoving(expense);
                      }}
                      className={iconButton}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {editing && (
        <ExpenseDialog
          // A new form for every expense that is opened.
          key={editing === "new" ? "new" : editing.id}
          expense={editing === "new" ? null : editing}
          shelf={shelf}
          today={today}
          pending={pending}
          error={error}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (await run(() => saveExpense(input))) setEditing(null);
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          title="წავშალო ეს ხარჯი?"
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (await run(() => deleteExpense(removing.id))) setRemoving(null);
          }}
        >
          <p>
            {EXPENSE_LABELS[removing.category]} · {formatDay(removing.date)} · {formatMoney(removing.amountGel)}. ხარჯი სამუდამოდ წაიშლება და მოგების
            ანგარიშში აღარ ჩაითვლება.
          </p>
          {removing.stock && <p>ჩამოწერილი {removing.stock.quantity} ცალი მარაგში დაბრუნდება.</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}

type ExpenseDialogProps = {
  /** The expense to change; null for a new one. */
  expense: AdminExpense | null;
  shelf: ShelfItem[];
  today: string;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: ExpenseInput) => void;
};

/** An expense: a new one, or one written down before. */
function ExpenseDialog({ expense, shelf, today, pending, error, onClose, onSave }: ExpenseDialogProps) {
  const [date, setDate] = useState(expense?.date ?? today);
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "unexpected");
  const [amount, setAmount] = useState(expense && !expense.stock ? String(expense.amountGel) : "");
  const [note, setNote] = useState(expense?.note ?? "");
  // A loss of stock: which variant, and how many pieces.
  const [fromStock, setFromStock] = useState(Boolean(expense?.stock));
  const [variantId, setVariantId] = useState(expense?.stock?.variantId ?? "");
  const [quantity, setQuantity] = useState(expense?.stock?.quantity ?? 1);
  const [query, setQuery] = useState("");

  // What the variant of a stored loss was: its pieces count as free again while the loss is changed.
  const stored = expense?.stock ?? null;
  const storedUnitCost = expense && stored && stored.quantity > 0 ? expense.amountGel / stored.quantity : 0;
  const onShelf = shelf.find((item) => item.variantId === variantId);
  const picked = onShelf ?? (stored && stored.variantId === variantId ? { ...stored, free: 0, unitCostGel: storedUnitCost } : null);
  const reach = (onShelf?.free ?? 0) + (stored && stored.variantId === variantId ? stored.quantity : 0);
  const lossOfStock = category === "loss" && fromStock;

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = shelf.filter((item) => words.every((word) => `${item.title} ${item.label} ${item.sku}`.toLowerCase().includes(word)));

  const submit = () =>
    onSave({
      ...(expense && { id: expense.id }),
      date,
      amountGel: lossOfStock ? null : typedNumber(amount),
      category,
      note,
      stock: lossOfStock ? { variantId, quantity } : null,
    });

  return (
    <Modal
      title={expense ? "ხარჯის რედაქტირება" : "ხარჯის ჩაწერა"}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>
            გაუქმება
          </Button>
          <Button type="submit" look="primary" disabled={pending || (lossOfStock && !picked)}>
            {pending ? "ინახება…" : "შენახვა"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">კატეგორია</legend>
          <div className="flex flex-wrap gap-2">
            {EXPENSE_CATEGORIES.map((entry) => (
              <label key={entry} className="relative cursor-pointer">
                <input type="radio" name="expense-category" value={entry} checked={category === entry} onChange={() => setCategory(entry)} className="peer sr-only" />
                <span
                  className={cn(
                    "inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition-colors",
                    "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
                    category === entry ? "bg-ink text-white" : "bg-haze text-ink hover:bg-line",
                  )}
                >
                  {EXPENSE_LABELS[entry]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {category === "loss" && (
          <div className="rounded-xl border border-line p-3">
            <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-bold">
              <input type="checkbox" checked={fromStock} onChange={(event) => setFromStock(event.target.checked)} className={checkbox} />
              ჩამოვწერო მარაგიდან
            </label>
            <p className="text-sm text-slate">დაზიანებული ან დაკარგული ბოთლისთვის: ცალი მარაგიდან მოაკლდება, თანხა კი მისი თვითღირებულება იქნება.</p>

            {fromStock &&
              (picked ? (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Thumb path={picked.image} size={44} />
                  <p className="min-w-32 flex-1 text-sm">
                    <span className="font-bold">{picked.title}</span>
                    {picked.label && <span className="text-slate"> · {picked.label}</span>}
                    <span className="block text-xs text-slate tabular-nums">თავისუფალია {reach} ც.</span>
                  </p>
                  <div role="group" aria-label="რაოდენობა" className="inline-flex h-10 items-center rounded-full border border-line bg-white">
                    <button
                      type="button"
                      aria-label="ნაკლები"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity(quantity - 1)}
                      className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                    >
                      <Minus aria-hidden className="size-4" />
                    </button>
                    <output className="min-w-6 text-center text-sm font-bold tabular-nums">{quantity}</output>
                    <button
                      type="button"
                      aria-label="მეტი"
                      disabled={quantity >= reach}
                      onClick={() => setQuantity(quantity + 1)}
                      className={cn("grid size-10 cursor-pointer place-items-center rounded-full hover:bg-haze disabled:pointer-events-none disabled:opacity-30", focusRing)}
                    >
                      <Plus aria-hidden className="size-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="სხვა პროდუქტის არჩევა"
                    title="სხვა პროდუქტის არჩევა"
                    onClick={() => {
                      setVariantId("");
                      setQuantity(1);
                    }}
                    className={iconButton}
                  >
                    <X aria-hidden className="size-5" />
                  </button>
                  <p className="w-full text-sm tabular-nums">
                    თანხა ≈ <span className="font-bold">{formatMoney(round(quantity * picked.unitCostGel))}</span>{" "}
                    <span className="text-slate">— ზუსტად დაითვლება შენახვისას, პარტიების თვითღირებულებით.</span>
                  </p>
                </div>
              ) : shelf.length === 0 ? (
                <p className="mt-3 rounded-xl bg-fog px-4 py-3 text-sm text-slate">მარაგში თავისუფალი ცალი არ არის. მოხსენი მონიშვნა და თანხა ხელით ჩაწერე.</p>
              ) : (
                <div className="mt-3">
                  <label className="relative block">
                    <span className="sr-only">მოძებნე პროდუქტი მარაგში</span>
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-steel" />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      // Enter in the search must not send the whole form.
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                      }}
                      placeholder="რომელი? — სახელი, ფერი ან კოდი"
                      enterKeyHint="search"
                      className={cn(inputClass, "pl-12")}
                    />
                  </label>
                  <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                    {matches.slice(0, SHOWN).map((item) => (
                      <li key={item.variantId}>
                        <button
                          type="button"
                          onClick={() => {
                            setVariantId(item.variantId);
                            setQuantity(1);
                          }}
                          className={cn("flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-mist", focusRing)}
                        >
                          <Thumb path={item.image} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="font-bold">{item.title}</span>
                            {item.label && <span className="text-slate"> · {item.label}</span>}
                            <span className="block text-xs text-slate">{item.sku}</span>
                          </span>
                          <span className="shrink-0 text-xs text-slate tabular-nums">{item.free} ც.</span>
                        </button>
                      </li>
                    ))}
                    {matches.length === 0 && <li className="px-3 py-3 text-sm text-slate">ვერაფერი მოიძებნა.</li>}
                  </ul>
                  {matches.length > SHOWN && <p className="mt-2 text-xs text-slate">ნაჩვენებია {SHOWN} — დააზუსტე ძიება.</p>}
                </div>
              ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="თარიღი">
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className={inputClass} />
          </Field>
          {!lossOfStock && (
            <Field label="თანხა, ₾">
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                inputMode="decimal"
                required
                maxLength={10}
                className={cn(inputClass, "tabular-nums")}
              />
            </Field>
          )}
        </div>

        <Field label="შენიშვნა" aside="არასავალდებულო">
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder={category === "ads" ? "მაგ. Facebook-ის რეკლამა, 5 დღე" : category === "loss" ? "მაგ. ტრანსპორტირებისას გატყდა" : "რაში დაიხარჯა"}
            className={textareaClass}
          />
        </Field>

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
