import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { PurchaseForm } from "@/components/admin/purchase-form";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listPickerItems } from "@/lib/admin/products";
import { lastRate, waitingLines } from "@/lib/admin/purchases";

export const metadata: Metadata = { title: "შესყიდვის ჩაწერა" };

export default async function NewPurchasePage({ searchParams }: { searchParams: Promise<{ fill?: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const { fill } = await searchParams;
  // The catalogue to pick from, what the open orders wait for and the last rate: one wait, not three.
  const [items, waiting, rate] = await Promise.all([listPickerItems(), waitingLines(), lastRate()]);
  return <PurchaseForm purchase={null} items={items} waiting={waiting} lastRate={rate} fill={fill === "orders"} today={dayInGeorgia()} />;
}
