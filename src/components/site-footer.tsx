import { LogoMark } from "./logo-mark";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/[0.06]">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-ink/55 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="flex items-center gap-2">
          <LogoMark className="size-5" />© {new Date().getFullYear()} Owala Space
        </p>
        <p>ფასები მითითებულია ლარში. Owala, FreeSip და SmoothSip მათი მფლობელების სავაჭრო ნიშნებია.</p>
      </div>
    </footer>
  );
}
