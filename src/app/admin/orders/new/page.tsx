import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { OrderForm } from "@/components/admin/order-form";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listPickerItems } from "@/lib/admin/products";

export const metadata: Metadata = { title: "შეკვეთის ჩაწერა" };

export default async function NewOrderPage() {
  if (!(await getSession())) return <SessionExpired />;
  return <OrderForm order={null} items={await listPickerItems()} today={dayInGeorgia()} />;
}
