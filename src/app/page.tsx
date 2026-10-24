import { Catalog } from "@/components/catalog";
import { Hero } from "@/components/hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Catalog />
      </main>
      <SiteFooter />
    </>
  );
}
