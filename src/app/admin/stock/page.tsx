import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { StockManager } from "@/components/admin/stock-manager";
import { StockTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { stockOverview } from "@/lib/admin/stock";

export const metadata: Metadata = { title: "მარაგი" };

export default async function StockPage() {
  if (!(await getSession())) return <SessionExpired />;
  const { levels, totals, waiting } = await stockOverview();
  return (
    <>
      <StockTabs />
      <StockManager levels={levels} totals={totals} waiting={waiting} />
    </>
  );
}
