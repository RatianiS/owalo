import { Clock, TriangleAlert } from "lucide-react";
import { STATUS_LABELS, STATUS_STYLES, daysBetween, formatDay, isOpen } from "@/lib/admin/format";
import type { AdminOrder } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/lib/order-types";
import { badge } from "./styles";

// The pieces of an order that more than one screen shows: its status, and when its goods are due.

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cn(badge, STATUS_STYLES[status])}>{STATUS_LABELS[status]}</span>;
}

/** "ჩამოვა 5 დღეში", "ჩამოვა ხვალ", "ვადა გავიდა 3 დღის წინ": how far the day of arrival is from today. */
export function arrivalText(expectedAt: string, today: string): { text: string; late: boolean } {
  const days = daysBetween(today, expectedAt);
  if (days < 0) return { text: `ვადა გავიდა ${-days} დღის წინ`, late: true };
  if (days === 0) return { text: "ჩამოვა დღეს", late: false };
  if (days === 1) return { text: "ჩამოვა ხვალ", late: false };
  return { text: `ჩამოვა ${days} დღეში`, late: false };
}

type ArrivalProps = {
  order: Pick<AdminOrder, "status" | "expectedAt">;
  /** Today in Georgia, "YYYY-MM-DD" — from the server, so that the server and the browser write the same words. */
  today: string;
};

/**
 * When an order's goods are due. While the order is on its way it counts the days — in red once the day
 * has passed —; for one that is sold or cancelled the day no longer matters, and nothing is shown.
 */
export function Arrival({ order, today }: ArrivalProps) {
  if (!order.expectedAt || !isOpen(order.status)) return null;
  const { text, late } = arrivalText(order.expectedAt, today);
  const Icon = late ? TriangleAlert : Clock;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", late ? "font-bold text-rose-700" : "text-slate")}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {text} · {formatDay(order.expectedAt)}
    </span>
  );
}
