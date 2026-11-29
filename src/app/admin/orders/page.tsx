import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { OrdersManager } from "@/components/admin/orders-manager";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listOrders } from "@/lib/admin/orders";

export const metadata: Metadata = { title: "შეკვეთები" };

/** As many of the newest orders as the screen filters and searches at once, without asking the database again. */
const NEWEST = 300;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  if (!(await getSession())) return <SessionExpired />;
  const { all } = await searchParams;
  const { orders, total } = await listOrders(all === "1" ? null : NEWEST);
  return <OrdersManager orders={orders} total={total} today={dayInGeorgia()} />;
}
