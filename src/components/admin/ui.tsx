import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { imageUrl } from "@/lib/images";
import { alertBox, badge, buttonClass, card, type ButtonLook, type ButtonSize } from "./styles";

// The small parts every screen of the admin panel is made of. None of them has a state of its own, so
// server pages and client components can both use them.

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  look?: ButtonLook;
  size?: ButtonSize;
  /** Fills its row. */
  wide?: boolean;
};

/** A pill button. It does nothing by itself unless it is told to submit: `type="submit"`. */
export function Button({ look, size, wide, type = "button", ...props }: ButtonProps) {
  return <button type={type} {...props} className={buttonClass(look, size, wide)} />;
}

type FieldProps = {
  label: string;
  /** A line of help under the field. */
  hint?: ReactNode;
  /** Beside the label, in small print: "არასავალდებულო". */
  aside?: string;
  className?: string;
  children: ReactNode;
};

/** A field with its label: the label wraps the field, so a tap on either reaches it. */
export function Field({ label, hint, aside, className, children }: FieldProps) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-bold">
        {label}
        {aside && <span className="font-normal text-slate">{aside}</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-slate">{hint}</span>}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className={alertBox}>
      {children}
    </p>
  );
}

/** A small mark beside a name; `tone` is its two colours, e.g. "bg-haze text-slate". */
export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={cn(badge, tone)}>{children}</span>;
}

/** A block of a page: a white card with, where it has one, a heading and a line beside it. */
export function Panel({ title, note, children }: { title?: string; note?: ReactNode; children: ReactNode }) {
  return (
    // `min-w-0`: as a cell of a grid it may get narrower than its longest line, which then wraps or is cut short.
    <section className={cn(card, "min-w-0 p-4 sm:p-6")}>
      {title && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-bold">{title}</h2>
          {note && <p className="text-sm text-slate">{note}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** What a page opens with: its name, a line about it, and the one or two things to do there. */
export function PageHeader({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-bold md:text-[30px]">{title}</h1>
        {text && <p className="mt-1 text-sm text-slate">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Where a list has nothing to show yet. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-fog px-4 py-8 text-center text-sm text-slate">{children}</p>;
}

/** One of the catalogue's photos, small and square: a row's face. An empty tile stands in where there is none. */
export function Thumb({ path, size, className }: { path: string | null; size: number; className?: string }) {
  const box = cn("shrink-0 rounded-lg bg-fog", className);
  if (!path) return <span aria-hidden className={box} style={{ width: size, height: size }} />;
  return (
    <img
      // Twice the size it is shown at: sharp on a phone's screen.
      src={imageUrl(path, size * 2, { still: true })}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn(box, "object-contain")}
    />
  );
}
