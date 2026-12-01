import type { Metadata } from "next";
import { LedgerManager } from "@/components/admin/ledger-manager";
import { SessionExpired } from "@/components/admin/nav";
import { FinanceTabs } from "@/components/admin/tabs";
import { getSession } from "@/lib/admin/auth";
import { dayInGeorgia } from "@/lib/admin/format";
import { listLedger } from "@/lib/admin/ledger";

export const metadata: Metadata = { title: "ხელფასები" };

/** What the shop pays its people: every salary, month by month and person by person. */
export default async function SalariesPage() {
  if (!(await getSession())) return <SessionExpired />;
  return (
    <>
      <FinanceTabs />
      <LedgerManager screen="salaries" entries={await listLedger(["salary"])} today={dayInGeorgia()} />
    </>
  );
}
