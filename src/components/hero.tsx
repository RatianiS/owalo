import { ArrowDown, CupSoda, Heart, Info, Lock, ShieldCheck, Snowflake } from "lucide-react";
import { findVariant, freeSipSizes, startingPrice } from "@/data/catalog";
import { accents, cn } from "@/lib/accents";
import { photoSrcSet, photoUrl } from "@/lib/images";
import { formatGel } from "@/lib/pricing";

const features = [
  { icon: Snowflake, title: "24 საათამდე სიცივე", text: "ორმაგი კედლის თერმოიზოლაცია", accent: "sky" },
  { icon: CupSoda, title: "2-in-1 თავსახური", text: "საწრუპით ან პირდაპირ", accent: "pink" },
  { icon: Lock, title: "საკეტიანი სახურავი", text: "ღილაკით იხსნება, სახელური საკეტიცაა", accent: "violet" },
  { icon: ShieldCheck, title: "BPA-ს გარეშე", text: "ტყვიისა და ფტალატების გარეშეც", accent: "emerald" },
] as const;

/** Bottle heights in the size line-up, relative to the 40oz bottle. */
const lineupScale: Record<number, number> = { 16: 0.7, 24: 0.84, 32: 0.92, 40: 1 };

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Phones: intro → bottles → details. Desktop: intro and details on the left, bottles on the right. */}
      <div className="mx-auto grid max-w-7xl gap-y-10 px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-x-16 lg:gap-y-8 lg:px-8 lg:pt-20 lg:pb-24">
        <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-ink/70 ring-1 ring-ink/[0.06]">
            <span aria-hidden className="flex gap-1">
              <span className="size-1.5 rounded-full bg-pink-400" />
              <span className="size-1.5 rounded-full bg-sky-400" />
              <span className="size-1.5 rounded-full bg-violet-400" />
              <span className="size-1.5 rounded-full bg-emerald-400" />
            </span>
            Owala FreeSip · 16oz – 40oz
          </p>

          <h1 className="mt-5 text-6xl leading-[0.95] font-semibold tracking-tight sm:text-7xl">
            owala{" "}
            <span className="bg-[linear-gradient(90deg,var(--color-pink-500),var(--color-violet-500),var(--color-sky-500),var(--color-emerald-500))] bg-clip-text text-transparent">
              space
            </span>
          </h1>

          <p className="mt-6 max-w-xl leading-relaxed text-ink/70 sm:text-lg">
            უჟანგავი ფოლადის თერმო ბოთლები დაპატენტებული FreeSip თავსახურით — დალიე ჩაშენებული
            საწრუპით ან გადახარე და დალიე პირდაპირ. ოთხი ზომა და ათობით ფერი ერთ სივრცეში.
          </p>
        </div>

        <SizeLineup className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center" />

        <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <ul className="grid max-w-xl grid-cols-2 gap-3">
            {features.map(({ icon: Icon, title, text, accent }) => (
              <li key={title} className="rounded-2xl bg-white/70 p-3.5 ring-1 ring-ink/[0.06] sm:p-4">
                <span className={cn("grid size-9 place-items-center rounded-full", accents[accent].icon)}>
                  <Icon aria-hidden className="size-[18px]" />
                </span>
                <p className="mt-3 text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs leading-snug text-ink/55">{text}</p>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 font-medium text-white transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              კატალოგის ნახვა
              <ArrowDown aria-hidden className="size-4" />
            </a>
            <p className="flex items-center gap-1.5 text-sm text-ink/55">
              <Info aria-hidden className="size-4 shrink-0" />
              FreeSip განკუთვნილია ცივი სასმელებისთვის.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function SizeLineup({ className }: { className?: string }) {
  return (
    <div className={cn("relative isolate", className)}>
      <div aria-hidden className="pointer-events-none absolute -inset-8 -z-10">
        <div className="absolute top-1/4 left-0 size-48 rounded-full bg-pink-200/70 blur-3xl" />
        <div className="absolute top-0 right-6 size-52 rounded-full bg-sky-200/70 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 size-56 rounded-full bg-violet-200/60 blur-3xl" />
        <div className="absolute right-0 bottom-8 size-48 rounded-full bg-emerald-200/60 blur-3xl" />
      </div>

      <ul
        aria-label="ზომები და ფასები"
        className="grid grid-cols-4 items-end gap-2 rounded-[2rem] bg-white px-3 pt-8 pb-5 shadow-xl shadow-ink/5 ring-1 ring-ink/[0.06] sm:gap-4 sm:px-6 sm:pt-10"
      >
        {freeSipSizes.map((size) => {
          const variant = findVariant(size, size.defaultAsin);
          const accent = accents[size.accent];
          return (
            <li key={size.id}>
              <a
                href={`#${size.id}`}
                className="group flex flex-col items-center rounded-2xl pb-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-500"
              >
                <span className="flex h-52 w-full items-end justify-center sm:h-72 lg:h-80">
                  <img
                    src={photoUrl(variant.image, 320)}
                    srcSet={photoSrcSet(variant.image, 320)}
                    alt={`${size.model} ${size.oz}oz — ${variant.name}`}
                    style={{ height: `${lineupScale[size.oz] * 100}%` }}
                    className="w-auto max-w-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-2"
                  />
                </span>
                <span aria-hidden className={cn("mt-1.5 h-2.5 w-4/5 rounded-[50%] blur-[5px]", accent.floor)} />
                <span className="mt-3 flex items-center gap-1 text-base font-semibold sm:text-lg">
                  <Heart aria-hidden className={cn("size-3.5 fill-current", accent.heart)} />
                  {size.oz}oz
                </span>
                <span className="text-xs text-ink/50">{size.volume}</span>
                <span className="mt-1.5 text-xs font-medium whitespace-nowrap tabular-nums sm:text-sm">
                  {formatGel(startingPrice(size))}-დან
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
