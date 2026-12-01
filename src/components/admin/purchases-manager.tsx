"use client";

import Link from "next/link";
import { useState } from "react";
import { PackageCheck, Pencil, Plane, Plus, Trash2, UserRound } from "lucide-react";
import { deletePurchase, markArrived } from "@/app/admin/stock/actions";
import { STATUS_LABELS, formatDay, formatMoney, formatUsd } from "@/lib/admin/format";
import type { AdminPurchase } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { ConfirmDialog } from "./modal";
import { buttonClass, card, focusRing, iconButton } from "./styles";
import { Badge, Button, Empty, ErrorNote, PageHeader, Thumb } from "./ui";
import { useAction } from "./use-action";

type PurchasesManagerProps = {
  /** The purchases, newest first. */
  purchases: AdminPurchase[];
  /** Today in Georgia, "YYYY-MM-DD". */
  today: string;
};

/** The purchases screen: every purchase as a card — what it holds, what it cost, where it is — to open, to mark as arrived and to delete. */
export function PurchasesManager({ purchases, today }: PurchasesManagerProps) {
  const [removing, setRemoving] = useState<AdminPurchase | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { pending, error, run, clearError } = useAction();

  const act = async (id: string, action: () => ReturnType<typeof markArrived>) => {
    setBusy(id);
    const done = await run(action);
    setBusy(null);
    return done !== null;
  };

  return (
    <div className="space-y-5">
      <PageHeader title="შესყიდვები" text="რა შეიძინე, რა ფასად და რა დაჯდა ჩამოტანა. თითო სტრიქონი მარაგის პარტიაა, თავისი თვითღირებულებით.">
        <Link href="/admin/stock/purchases/new" prefetch={false} className={buttonClass("primary")}>
          <Plus aria-hidden className="size-4" />
          შესყიდვის ჩაწერა
        </Link>
      </PageHeader>

      {error && !removing && <ErrorNote>{error}</ErrorNote>}

      {purchases.length === 0 ? (
        <Empty>ჯერ არცერთი შესყიდვა არ არის ჩაწერილი. თუ ბოთლები უკვე გაქვს, ჩაწერე ისინი პირველ შესყიდვად — ეს იქნება შენი საწყისი მარაგი.</Empty>
      ) : (
        <ul className="space-y-3">
          {purchases.map((purchase) => {
            const taken = purchase.lines.reduce((sum, line) => sum + line.reserved + line.sold + line.lost, 0);
            const free = purchase.lines.reduce((sum, line) => sum + line.free, 0);
            return (
              <li key={purchase.id} className={cn(card, "p-4 sm:p-5", pending && busy === purchase.id && "opacity-60")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <p className="font-bold tabular-nums">{purchase.number}</p>
                  {purchase.arrivedAt ? (
                    <Badge tone="bg-emerald-100 text-emerald-900">
                      <PackageCheck aria-hidden className="size-3.5" />
                      ჩამოვიდა {formatDay(purchase.arrivedAt)}
                    </Badge>
                  ) : (
                    <Badge tone="bg-sky-100 text-sky-900">
                      <Plane aria-hidden className="size-3.5" />
                      გზაშია
                    </Badge>
                  )}
                  <p className="ml-auto text-sm text-slate">
                    შეძენილია {formatDay(purchase.purchasedAt)} · კურსი {purchase.usdRate}
                  </p>
                </div>

                <ul className="mt-3 space-y-2">
                  {purchase.lines.map((line) => (
                    <li key={line.lineId} className="flex items-center gap-3 text-sm">
                      <Thumb path={line.image} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="font-bold">{line.title}</span>
                        {line.label && <span className="text-slate"> · {line.label}</span>}
                        <span className="block text-xs text-slate tabular-nums">
                          {line.sku} · თავისუფალია {line.free}
                          {line.reserved > 0 && <> · ელოდება {line.reserved}</>}
                          {line.sold > 0 && <> · გაიყიდა {line.sold}</>}
                          {line.lost > 0 && <> · ზარალი {line.lost}</>}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        {line.quantity} × {formatUsd(line.unitUsd)}
                        <span className="block text-xs text-slate">{formatMoney(line.unitCostGel)} / ც.</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-fog p-3 text-center">
                  <Sum label="საქონელი" value={formatMoney(purchase.goodsGel)} detail={formatUsd(purchase.goodsUsd)} />
                  <Sum label="ხარჯები" value={formatMoney(purchase.costsGel)} detail={`${purchase.costs.length} სტრიქონი`} />
                  <Sum label="სულ" value={formatMoney(purchase.totalGel)} detail={`${purchase.pieces} ცალი`} />
                </dl>

                {/* Who it was bought for: the orders that hold its pieces. A purchase without any is the shop's own stock. */}
                {purchase.orders.length > 0 && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <UserRound aria-hidden className="size-4 shrink-0 text-steel" />
                    <span className="text-slate">შეკვეთისთვის:</span>
                    {purchase.orders.map((order, at) => (
                      <span key={order.id}>
                        <Link href={`/admin/orders/${order.id}`} prefetch={false} className={cn("rounded-sm font-bold underline underline-offset-2", focusRing)}>
                          {order.number}
                        </Link>{" "}
                        {order.customerName}
                        <span className="text-slate tabular-nums">
                          {" "}
                          · {order.pieces} ც. · {STATUS_LABELS[order.status]}
                        </span>
                        {at < purchase.orders.length - 1 && ","}
                      </span>
                    ))}
                  </p>
                )}

                {purchase.note && <p className="mt-3 text-sm whitespace-pre-line text-slate">{purchase.note}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-3">
                  <p className="text-sm text-slate tabular-nums">
                    {free} თავისუფალი · {taken} აღებული
                  </p>
                  <div className="ml-auto flex items-center gap-1">
                    {!purchase.arrivedAt && (
                      <Button look="outline" size="sm" disabled={pending} onClick={() => act(purchase.id, () => markArrived(purchase.id, today))}>
                        <PackageCheck aria-hidden className="size-4" />
                        ჩამოვიდა
                      </Button>
                    )}
                    <Link
                      href={`/admin/stock/purchases/${purchase.id}`}
                      prefetch={false}
                      aria-label={`${purchase.number}: რედაქტირება`}
                      title="რედაქტირება"
                      className={iconButton}
                    >
                      <Pencil aria-hidden className="size-5" />
                    </Link>
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`${purchase.number}: წაშლა`}
                      title="წაშლა"
                      onClick={() => {
                        clearError();
                        setRemoving(purchase);
                      }}
                      className={iconButton}
                    >
                      <Trash2 aria-hidden className="size-5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {removing && (
        <ConfirmDialog
          title={`წავშალო შესყიდვა ${removing.number}?`}
          confirmLabel="წაშლა"
          pending={pending}
          error={error}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            if (await act(removing.id, () => deletePurchase(removing.id))) setRemoving(null);
          }}
        >
          <p>შესყიდვა სამუდამოდ წაიშლება და მისი ცალები მარაგიდან გაქრება. წაშლა შეცდომით ჩაწერილისთვისაა.</p>
          <p>თუ მისი ცალები უკვე შეკვეთებშია ან ზარალად არის ჩაწერილი, წაშლა ვერ მოხერხდება — ჯერ ის ჩანაწერები უნდა შეცვალო.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Sum({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div>
      <dt className="text-xs text-slate">{label}</dt>
      <dd className="font-bold tabular-nums">{value}</dd>
      <dd className="text-xs text-slate tabular-nums">{detail}</dd>
    </div>
  );
}
