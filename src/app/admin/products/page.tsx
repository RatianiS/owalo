import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { ProductsManager } from "@/components/admin/products-manager";
import { ProductTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { newsCount } from "@/lib/admin/news";
import { listProducts } from "@/lib/admin/products";

export const metadata: Metadata = { title: "პროდუქტები" };

export default async function ProductsPage() {
  if (!(await getSession())) return <SessionExpired />;
  // The list and the count for the tab are asked for side by side: one wait, not two.
  const [{ products, syncedAt }, news] = await Promise.all([listProducts(), newsCount()]);
  return (
    <>
      <ProductTabs news={news} />
      <ProductsManager products={products} syncedAt={syncedAt} />
    </>
  );
}
