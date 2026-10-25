import { freeSipSizes } from "@/data/catalog";
import { LogoMark } from "./logo-mark";

export function SiteHeader() {
  return (
    <header id="top" className="sticky top-0 z-30 border-b border-ink/[0.06] bg-cream/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-500">
          <LogoMark className="size-7" />
          <span className="text-xl font-semibold tracking-tight">
            owala <span className="font-light">space</span>
          </span>
        </a>

        <nav aria-label="ნავიგაცია" className="flex items-center gap-1">
          {freeSipSizes.map((size) => (
            <a
              key={size.id}
              href={`#${size.id}`}
              className="hidden rounded-full px-3 py-1.5 text-sm font-medium text-ink/65 transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-sky-500 md:inline-flex"
            >
              {size.oz}oz
            </a>
          ))}
          <a
            href="#catalog"
            className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 md:ml-2"
          >
            კატალოგი
          </a>
        </nav>
      </div>
    </header>
  );
}
