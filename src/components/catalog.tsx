import { Coffee, Snowflake } from "lucide-react";
import { productLines } from "@/data/catalog";
import { cn } from "@/lib/accents";
import { SizeCard } from "./size-card";

const drinkBadges = {
  cold: { icon: Snowflake, label: "ცივი სასმელებისთვის", className: "bg-sky-100 text-sky-700" },
  hot: { icon: Coffee, label: "ცხელი სასმელებისთვის", className: "bg-orange-100 text-orange-700" },
} as const;

export function Catalog() {
  return (
    <section id="catalog" aria-labelledby="catalog-title" className="scroll-mt-16 pb-20 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="catalog-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
              კატალოგი
            </h2>
            <p className="mt-2 text-ink/60">აირჩიე ზომა და ფერი — ბოთლის ფოტო მაშინვე შეიცვლება.</p>
          </div>
          <p className="text-sm text-ink/50">პრინტიანი დიზაინების ფასი შეიძლება განსხვავდებოდეს.</p>
        </div>

        <div className="mt-8 divide-y divide-ink/[0.06]">
          {productLines.map((line) => {
            const badge = drinkBadges[line.use];
            const BadgeIcon = badge.icon;
            return (
              <section
                key={line.id}
                id={line.id}
                aria-labelledby={`${line.id}-title`}
                className="scroll-mt-20 py-12 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 id={`${line.id}-title`} className="text-2xl font-semibold tracking-tight">
                    {line.name}
                  </h3>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
                      badge.className,
                    )}
                  >
                    <BadgeIcon aria-hidden className="size-4" />
                    {badge.label}
                  </span>
                </div>
                <p className="mt-2 max-w-2xl text-ink/60">{line.description}</p>

                <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {line.sizes.map((size) => (
                    <SizeCard key={size.id} size={size} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
