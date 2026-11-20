"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Up to this many choices share one track, as on owalalife.com; with more, each becomes a pill of its own. */
const SEGMENTS = 3;

// What a choice looks like, chosen or not. `face` is the shape both looks share.
const face =
  "flex min-h-10 flex-col items-center justify-center rounded-full py-1.5 text-center leading-5 font-bold wrap-anywhere transition-colors duration-200";

const looks = {
  /** Owala's segmented control: one track cut into equal parts. */
  segments: {
    group: "flex rounded-full bg-ink/[0.08]",
    part: "min-w-0 flex-1",
    face: "px-3",
    off: "text-ink",
    on: "bg-ink text-[#eaeff2]",
  },
  /** Separate pills that wrap onto as many lines as they need. */
  pills: {
    group: "flex flex-wrap gap-2",
    part: "",
    face: "px-4",
    off: "bg-haze text-ink hover:bg-line",
    on: "bg-ink text-white",
  },
};

const lookFor = (choices: number, pills: boolean) => (pills || choices > SEGMENTS ? looks.pills : looks.segments);

/** What a choice reads: its name and, under it, a note in small print — the millilitres of a size. */
type ChoiceText = { label: string; note?: string | null };

function Text({ label, note }: ChoiceText) {
  return (
    <>
      <span>{label}</span>
      {note && <span className="text-xs leading-4 font-normal">{note}</span>}
    </>
  );
}

type OptionRowProps = {
  /** Id of the label — what the group of choices below is `aria-labelledby`. */
  labelId: string;
  /** What is being chosen: "Size". */
  label: string;
  children: ReactNode;
};

/** One row of the buy box: the name of an option and, under it, its choices. */
export function OptionRow({ labelId, label, children }: OptionRowProps) {
  return (
    <div className="mt-6">
      <p id={labelId} className="mb-1">
        {label}
      </p>
      {children}
    </div>
  );
}

type ChoiceRadiosProps = {
  /** Radio group name — unique on the page. */
  name: string;
  /** Names the group for screen readers: the id of a visible label… */
  labelledBy?: string;
  /** …or, where there is none, a label of its own. */
  label?: string;
  value: string;
  choices: (ChoiceText & { value: string })[];
  onChange: (value: string) => void;
  /** Separate pills however few the choices — a filter rather than an option of the product. */
  pills?: boolean;
};

/** The choices of a row as radio buttons that look like Owala's segmented control or, past three, like pills. */
export function ChoiceRadios({ name, labelledBy, label, value, choices, onChange, pills = false }: ChoiceRadiosProps) {
  const look = lookFor(choices.length, pills);

  return (
    <div role="radiogroup" aria-labelledby={labelledBy} aria-label={label} className={look.group}>
      {choices.map((choice) => (
        <label key={choice.value} className={cn("relative flex cursor-pointer", look.part)}>
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={choice.value === value}
            onChange={() => onChange(choice.value)}
            className="peer sr-only"
          />
          <span
            className={cn(
              face,
              look.face,
              "flex-1",
              choice.value === value ? look.on : look.off,
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
            )}
          >
            <Text label={choice.label} note={choice.note} />
          </span>
        </label>
      ))}
    </div>
  );
}

type ChoiceLinksProps = {
  /** Id of the visible label that names the group. */
  labelledBy: string;
  choices: (ChoiceText & { href: string; current: boolean })[];
};

/** The same look for a row whose choices are pages: every one a link but the page the visitor is on. */
export function ChoiceLinks({ labelledBy, choices }: ChoiceLinksProps) {
  const look = lookFor(choices.length, false);

  return (
    <div role="group" aria-labelledby={labelledBy} className={look.group}>
      {choices.map((choice) =>
        choice.current ? (
          <span key={choice.href} aria-current="true" className={cn(face, look.face, look.part, look.on)}>
            <Text label={choice.label} note={choice.note} />
          </span>
        ) : (
          <Link
            key={choice.href}
            href={choice.href}
            // The address changes with every pick; fetching each of them ahead would be wasted.
            prefetch={false}
            className={cn(
              face,
              look.face,
              look.part,
              look.off,
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            )}
          >
            <Text label={choice.label} note={choice.note} />
          </Link>
        ),
      )}
    </div>
  );
}
