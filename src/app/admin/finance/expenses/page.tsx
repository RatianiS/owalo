import type { Metadata } from "next";
import { ExpensesManager } from "@/components/admin/expenses-manager";
import { SessionExpired } from "@/components/admin/nav";
import { FinanceTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { listExpenses } from "@/lib/admin/expenses";
import { dayInGeorgia } from "@/lib/admin/format";
import { shelfItems } from "@/lib/admin/stock";

export const metadata: Metadata = { title: "ხარჯები" };

export default async function ExpensesPage() {
  if (!(await getSession())) return <SessionExpired />;
  // The expenses and what the shop has on its shelf to lose: one wait, not two.
  const [expenses, shelf] = await Promise.all([listExpenses(), shelfItems()]);
  return (
    <>
      <FinanceTabs />
      <ExpensesManager expenses={expenses} shelf={shelf} today={dayInGeorgia()} />
    </>
  );
}
