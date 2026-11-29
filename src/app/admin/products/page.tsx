import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { ProductsManager } from "@/components/admin/products-manager";
import { getSession } from "@/lib/admin/auth";
import { listProducts } from "@/lib/admin/products";

export const metadata: Metadata = { title: "პროდუქტები" };

export default async function ProductsPage() {
  if (!(await getSession())) return <SessionExpired />;
  const { products, syncedAt } = await listProducts();
  return <ProductsManager products={products} syncedAt={syncedAt} />;
}
