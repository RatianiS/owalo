import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionExpired } from "@/components/admin/nav";
import { OrderForm } from "@/components/admin/order-form";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { objectId } from "@/lib/admin/input";
import { getOrder } from "@/lib/admin/orders";
import { listPickerItems } from "@/lib/admin/products";

export const metadata: Metadata = { title: "შეკვეთა" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const id = objectId((await params).id);
  if (!id) notFound();
  // The order and the catalogue to add from are asked for side by side: one wait, not two.
  const [order, items] = await Promise.all([getOrder(id), listPickerItems()]);
  if (!order) notFound();
  return <OrderForm order={order} items={items} today={dayInGeorgia()} />;
}
