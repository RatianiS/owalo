import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { PurchaseForm } from "@/components/admin/purchase-form";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listPickerItems } from "@/lib/admin/products";
import { lastRate, waitingLines } from "@/lib/admin/purchases";
import { usdRateToday } from "@/lib/admin/usd-rate";

export const metadata: Metadata = { title: "შესყიდვის ჩაწერა" };

export default async function NewPurchasePage({ searchParams }: { searchParams: Promise<{ fill?: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const { fill } = await searchParams;
  // The catalogue to pick from, what the open orders wait for, the last rate and the bank's rate of today: one wait, not four.
  const [items, waiting, rate, official] = await Promise.all([listPickerItems(), waitingLines(), lastRate(), usdRateToday()]);
  return <PurchaseForm purchase={null} items={items} waiting={waiting} lastRate={rate} officialRate={official} fill={fill === "orders"} today={dayInGeorgia()} />;
}
