import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { ProductForm } from "@/components/admin/product-form";
import { getSession } from "@/lib/admin/auth";
import { listCategories } from "@/lib/admin/products";

export const metadata: Metadata = { title: "პროდუქტის დამატება" };

export default async function NewProductPage() {
  if (!(await getSession())) return <SessionExpired />;
  return <ProductForm categories={await listCategories()} />;
}
