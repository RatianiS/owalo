import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { PricesManager } from "@/components/admin/prices-manager";
import { ProductTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { newsCount } from "@/lib/admin/news";
import { listPriceChanges, listPriceRows } from "@/lib/admin/prices";

export const metadata: Metadata = { title: "ფასები" };

export default async function PricesPage() {
  if (!(await getSession())) return <SessionExpired />;
  // The rows, the history and the count for the tab are asked for side by side: one wait, not three.
  const [{ rows, categories }, history, news] = await Promise.all([listPriceRows(), listPriceChanges(), newsCount()]);
  return (
    <>
      <ProductTabs news={news} />
      <PricesManager rows={rows} categories={categories} history={history} />
    </>
  );
}
