import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionExpired } from "@/components/admin/nav";
import { ProductEditor } from "@/components/admin/product-editor";
import { getSession } from "@/lib/admin/auth";
import { getProduct } from "@/lib/admin/products";

export const metadata: Metadata = { title: "პროდუქტი" };

export default async function ProductPage({ params }: { params: Promise<{ handle: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const { handle } = await params;
  // What is no handle is not asked of the database.
  const found = /^[a-z0-9][a-z0-9-]{0,80}$/.test(handle) ? await getProduct(handle) : null;
  if (!found) notFound();
  return <ProductEditor product={found.product} categories={found.categories} />;
}
