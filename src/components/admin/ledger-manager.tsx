"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteLedgerEntry, saveLedgerEntry } from "@/app/admin/finance/actions";
import { formatDay, formatMoney, formatMonth, monthOf } from "@/lib/admin/format";
import type { AdminLedgerEntry, LedgerInput } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import type { LedgerKind } from "@/lib/ledger";
import { ConfirmDialog, Modal } from "./modal";
import { card, focusRing, iconButton, inputClass, textareaClass } from "./styles";
import { Badge, Button, Empty, ErrorNote, Field, PageHeader } from "./ui";
import { useAction } from "./use-action";

const round = (value: number) => Math.round(value * 100) / 100;

/** A number as typed: null for an empty field, NaN for what is no number. */
const typedNumber = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : null);

const sumOf = (entries: AdminLedgerEntry[], kind?: LedgerKind) => round(entries.reduce((sum, entry) => (kind && entry.kind !== kind ? sum : sum + entry.amountGel), 0));

/** The words of each kind of entry: its mark, its form, and what its form says the entry does. */
const KINDS: Record<LedgerKind, { label: string; tone: string; add: string; edit: string; person: string; note: string; hint: string; remove: string }> = {
  salary: {
    label: "ხელფასი",
    tone: "bg-sky-100 text-sky-900",
    add: "ხელფასის ჩაწერა",
    edit: "ხელფასის რედაქტირება",
    person: "ვის",
    note: "მაგ. ნოემბრის ხელფასი",
    hint: "ხელფასი ხარჯია: აკლდება იმ თვის მოგებას, რომელშიც ეს თარიღია, და ბიუჯეტს.",
    remove: "ხელფასი სამუდამოდ წაიშლება: მოგებასა და ბიუჯეტს აღარ მოაკლდება.",
  },
  withdrawal: {
    label: "გატანა",
    tone: "bg-rose-100 text-rose-900",
    add: "თანხის გატანა",
    edit: "გატანილი თანხის რედაქტირება",
    person: "ვინ გაიტანა",
    note: "მაგ. პირადი საჭიროებისთვის",
    hint: "გატანილი თანხა ხარჯი არ არის: მოგებას არ ცვლის, მხოლოდ ბიუჯეტს აკლდება.",
    remove: "ჩანაწერი სამუდამოდ წაიშლება და ეს თანხა ბიუჯეტს აღარ მოაკლდება.",
  },
  deposit: {
    label: "შეტანა",
    tone: "bg-emerald-100 text-emerald-900",
    add: "თანხის შეტანა",
    edit: "შეტანილი თანხის რედაქტირება",
    person: "ვინ შეიტანა",
    note: "მაგ. საწყისი კაპიტალი",
    hint: "შეტანილი თანხა შემოსავალი არ არის: მოგებას არ ცვლის, მხოლოდ ბიუჯეტს ემატება.",
    remove: "ჩანაწერი სამუდამოდ წაიშლება და ეს თანხა ბიუჯეტს აღარ დაემატება.",
  },
};

/** The two screens the ledger is kept on. */
const SCREENS = {
  salaries: {
    title: "ხელფასები",
    text: "ვის როდის რამდენი გადაუხადე. ხელფასი ხარჯია: აკლდება იმ თვის მოგებას, როცა გაიცა, და ბიუჯეტს.",
    empty: "ჯერ არცერთი ხელფასი არ არის ჩაწერილი.",
  },
  budget: {
    title: "ბიუჯეტი",
    text: "რამდენი ფული აქვს ბიზნესს: რაც შემოვიდა, გამოკლებული რაც გავიდა — და რა გაიტანე ან შეიტანე შენ თვითონ.",
    empty: "ჯერ არც გატანილი და არც შეტანილი თანხა არ არის ჩაწერილი.",
  },
} as const;

type LedgerManagerProps = {
  /** Which screen: the salaries, or the budget with what the owner took out and put in. */
  screen: keyof typeof SCREENS;
  /** The screen's entries, newest first. */
  entries: AdminLedgerEntry[];
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
  /** What stands between the page's heading and the list — the budget's figures, drawn by the server. */
  children?: ReactNode;
};

/**
 * A screen of the shop's ledger: its entries month by month — to write down, to change and to delete. The
 * salaries are told apart by who was paid; on the budget's screen, by whether the money went out or came in.
 */
export function LedgerManager({ screen, entries, today, children }: LedgerManagerProps) {
  const { title, text, empty } = SCREENS[screen];
  const salaries = screen === "salaries";
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<{ kind: LedgerKind; entry: AdminLedgerEntry | null } | null>(null);
  const [removing, setRemoving] = useState<AdminLedgerEntry | null>(null);
  const { pending, error, run, clearError } = useAction();

  // What the list can be narrowed down to: on the salaries' screen a person, on the budget's a kind.
  const groupOf = (entry: AdminLedgerEntry) => (salaries ? entry.person : entry.kind);
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) counts.set(salaries ? entry.person : entry.kind, (counts.get(salaries ? entry.person : entry.kind) ?? 0) + 1);
    return [...counts].map(([id, count]) => ({ id, count, label: salaries ? id : id === "withdrawal" ? "გატანილი" : "შეტანილი" }));
  }, [entries, salaries]);
  // A group whose last entry was deleted falls back to all of them.
  const active = groups.some((group) => group.id === filter) ? filter : "all";
  const found = entries.filter((entry) => active === "all" || groupOf(entry) === active);

  // The entries by month, newest month first; they come sorted by day already.
  const months = useMemo(() => {
    const byMonth = new Map<string, AdminLedgerEntry[]>();
    for (const entry of found) byMonth.set(monthOf(entry.date), [...(byMonth.get(monthOf(entry.date)) ?? []), entry]);
    return [...byMonth];
  }, [found]);

  // The names written down so far, the latest first: what the form offers.
  const people = useMemo(() => [...new Set(entries.map((entry) => entry.person).filter(Boolean))], [entries]);

  const open = (kind: LedgerKind, entry: AdminLedgerEntry | null = null) => {
    clearError();
    setEditing({ kind, entry });
  };

  /** What a list of entries comes to, in the screen's own words. */
  const totals = (list: AdminLedgerEntry[]) => {
    if (salaries) return formatMoney(sumOf(list));
    const out = sumOf(list, "withdrawal");
    const back = sumOf(list, "deposit");
    return [out > 0 && `გატანილი ${formatMoney(out)}`, back > 0 && `შეტანილი ${formatMoney(back)}`].filter(Boolean).join(" · ");
  };

  return (
    <div className="space-y-5">
      <PageHeader title={title} text={text}>
        {salaries ? (
          <Button look="primary" onClick={() => open("salary")}>
            <Plus aria-hidden className="size-4" />
            {KINDS.salary.add}
          </Button>
        ) : (
          <>
            <Button look="quiet" onClick={() => open("deposit")}>
              <ArrowDownToLine aria-hidden className="size-4" />
              {KINDS.deposit.add}
            </Button>
            <Button look="primary" onClick={() => open("withdrawal")}>
              <ArrowUpFromLine aria-hidden className="size-4" />
              {KINDS.withdrawal.add}
            </Button>
          </>
        )}
      </PageHeader>

      {children}

      {!salaries && <h2 className="pt-1 text-lg font-bold">გატანილი და შეტანილი თანხები</h2>}

      {entries.length > 0 && (
        <div role="group" aria-label={salaries ? "ვის" : "სახეობა"} className="flex flex-wrap gap-2">
          {[{ id: "all", count: entries.length, label: "ყველა" }, ...(groups.length > 1 ? groups : [])].map((group) => (
            <button
              key={group.id}
              type="button"
              aria-pressed={group.id === active}
              onClick={() => setFilter(group.id)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm whitespace-nowrap transition-colors",
                group.id === active ? "bg-ink font-bold text-white" : "bg-white text-ink hover:bg-haze",
                focusRing,
              )}
            >
              {group.label}
              <span className={cn("tabular-nums", group.id === active ? "text-white/70" : "text-slate")}>{group.count}</span>
            </button>
          ))}
          <p className="ml-auto self-center text-sm tabular-nums">
            {salaries && "სულ "}
            <span className="font-bold">{totals(found)}</span>
          </p>
        </div>
      )}

      {error && !editing && !removing && <ErrorNote>{error}</ErrorNote>}

      {entries.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        months.map(([month, list]) => (
          <section key={month} className={cn(card, "overflow-hidden")}>
            <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 bg-fog px-4 py-2.5 sm:px-5">
              <span className="font-bold">{formatMonth(month)}</span>
              <span className="text-sm font-bold tabular-nums">{totals(list)}</span>
            </h3>
            <ul className="divide-y divide-line">
              {list.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {!salaries && <Badge tone={KINDS[entry.kind].tone}>{KINDS[entry.kind].label}</Badge>}
                      {entry.person && <span className="font-bold">{entry.person}</span>}
                      <span className="text-xs text-slate tabular-nums">{formatDay(entry.date)}</span>
                    </p>
                    {entry.note && <p className="mt-1 text-sm whitespace-pre-line text-slate">{entry.note}</p>}
                  </div>
                  <p className="shrink-0 font-bold tabular-nums">
                    {!salaries && (entry.kind === "deposit" ? "+ " : "− ")}
                    {formatMoney(entry.amountGel)}
                  </p>
                  <div className="flex shrink-0 items-center">
                    <button type="button" disabled={pending} aria-label="რედაქტირება" title="რედაქტირება" onClick={() => open(entry.kind, entry)} className={iconButton}>
                      <Pencil aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label="წაშლა"
                      title="წაშლა"
                      onClick={() => {
                        clearError();
                        setRemoving(entry);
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
        <EntryDialog
          // A new form for every entry that is opened.
          key={editing.entry?.id ?? `new-${editing.kind}`}
          kind={editing.kind}
          entry={editing.entry}
          people={people}
          today={today}
          pending={pending}
          error={error}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (await run(() => saveLedgerEntry(input))) setEditing(null);
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          title={`წავშალო ეს ${KINDS[removing.kind].label.toLowerCase()}?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (await run(() => deleteLedgerEntry(removing.id))) setRemoving(null);
          }}
        >
          <p>
            {[removing.person, formatDay(removing.date), formatMoney(removing.amountGel)].filter(Boolean).join(" · ")}. {KINDS[removing.kind].remove}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

type EntryDialogProps = {
  kind: LedgerKind;
  /** The entry to change; null for a new one. */
  entry: AdminLedgerEntry | null;
  /** Names to offer. */
  people: string[];
  today: string;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: LedgerInput) => void;
};

/** A salary, a withdrawal or a deposit: a new one, or one written down before. */
function EntryDialog({ kind, entry, people, today, pending, error, onClose, onSave }: EntryDialogProps) {
  const words = KINDS[kind];
  const [person, setPerson] = useState(entry?.person ?? "");
  const [amount, setAmount] = useState(entry ? String(entry.amountGel) : "");
  const [date, setDate] = useState(entry?.date ?? today);
  const [note, setNote] = useState(entry?.note ?? "");
  const names = useId();

  return (
    <Modal
      title={entry ? words.edit : words.add}
      text={words.hint}
      onClose={onClose}
      onSubmit={() => onSave({ ...(entry && { id: entry.id }), kind, date, amountGel: typedNumber(amount), person, note })}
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
        <Field label={words.person} aside={kind === "salary" ? undefined : "არასავალდებულო"}>
          <input
            value={person}
            onChange={(event) => setPerson(event.target.value)}
            required={kind === "salary"}
            maxLength={80}
            list={names}
            autoComplete="off"
            className={inputClass}
          />
          <datalist id={names}>
            {people.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="თანხა, ₾">
            <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" required maxLength={10} className={cn(inputClass, "tabular-nums")} />
          </Field>
          <Field label="თარიღი">
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required className={inputClass} />
          </Field>
        </div>

        <Field label="შენიშვნა" aside="არასავალდებულო">
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={500} placeholder={words.note} className={textareaClass} />
        </Field>

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  );
}
