import { sizes } from "@/data/catalog";
import { SizeCard } from "./size-card";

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

        <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {sizes.map((size) => (
            <SizeCard key={size.id} size={size} />
          ))}
        </div>
      </div>
    </section>
  );
}
