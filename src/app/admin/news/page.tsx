import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { NewsManager } from "@/components/admin/news-manager";
import { ProductTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { listNews } from "@/lib/admin/news";

export const metadata: Metadata = { title: "Owala-ს სიახლეები" };

export default async function NewsPage() {
  if (!(await getSession())) return <SessionExpired />;
  const { waiting, rejected, categories } = await listNews();
  return (
    <>
      <ProductTabs news={waiting.length} />
      <NewsManager waiting={waiting} rejected={rejected} categories={categories} />
    </>
  );
}
