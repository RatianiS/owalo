import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { PurchasesManager } from "@/components/admin/purchases-manager";
import { StockTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listPurchases } from "@/lib/admin/purchases";

export const metadata: Metadata = { title: "შესყიდვები" };

export default async function PurchasesPage() {
  if (!(await getSession())) return <SessionExpired />;
  return (
    <>
      <StockTabs />
      <PurchasesManager purchases={await listPurchases()} today={dayInGeorgia()} />
    </>
  );
}
