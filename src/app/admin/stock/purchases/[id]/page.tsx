import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SessionExpired } from "@/components/admin/nav";
import { PurchaseForm } from "@/components/admin/purchase-form";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { objectId } from "@/lib/admin/input";
import { listPickerItems } from "@/lib/admin/products";
import { getPurchase, lastRate, waitingLines } from "@/lib/admin/purchases";

export const metadata: Metadata = { title: "შესყიდვა" };

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const id = objectId((await params).id);
  if (!id) notFound();
  // The purchase, the catalogue to add from and what the open orders wait for: one wait, not four.
  const [purchase, items, waiting, rate] = await Promise.all([getPurchase(id), listPickerItems(), waitingLines(), lastRate()]);
  if (!purchase) notFound();
  // The bank's rate of the purchase's own day is asked for by the form itself: the page does not wait a second time for it.
  return <PurchaseForm purchase={purchase} items={items} waiting={waiting} lastRate={rate} officialRate={null} fill={false} today={dayInGeorgia()} />;
}
