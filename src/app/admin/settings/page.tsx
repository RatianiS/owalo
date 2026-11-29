import type { Metadata } from "next";
import { SessionExpired } from "@/components/admin/nav";
import { PasswordForm } from "@/components/admin/password-form";
import { RefreshSiteButton } from "@/components/admin/refresh-site-button";
import { PageHeader, Panel } from "@/components/admin/ui";
import { getSession } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "პარამეტრები" };

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) return <SessionExpired />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="პარამეტრები"
        text={
          <>
            შესული ხარ როგორც <span className="font-bold text-ink">{session.username}</span>.
          </>
        }
      />

      <Panel title="პაროლის შეცვლა">
        <p className="mb-4 max-w-prose text-sm text-slate">
          {session.temporary
            ? "ახლა დროებითი პაროლით ხარ შესული. დააყენე საკუთარი — დროებითი ამის შემდეგ აღარ იმუშავებს."
            : "ახალი პაროლი მაშინვე ამოქმედდება. სხვა მოწყობილობებზე გახსნილი სესიები დასრულდება."}
        </p>
        <PasswordForm />
      </Panel>

      <Panel title="საიტის განახლება">
        <p className="mb-4 max-w-prose text-sm text-slate">
          რასაც ამ პანელში ცვლი — ფასი, ფასდაკლება, დამალვა, ახალი პროდუქტი — საიტზე მაშინვე ჩანს. ეს ღილაკი საჭიროა
          მხოლოდ მაშინ, როცა ბაზა პანელის გარეთ შეიცვალა: მაგალითად, <code className="text-ink">npm run sync:catalog</code>
          -ის შემდეგ. მის გარეშეც საიტი ათ წუთში თავად განახლდება.
        </p>
        <RefreshSiteButton />
      </Panel>
    </div>
  );
}
