import { DollarSign } from "lucide-react";
import { formatDay, formatRate } from "@/lib/admin/format";
import type { UsdRate } from "@/lib/admin/types";
import { usdRateToday } from "@/lib/admin/usd-rate";
import { Stat } from "./stat";

// The dollar's official rate of today, as the panel shows it. Each of these asks for the rate itself and is
// drawn inside a <Suspense> of its own: on the first visit of a day the rate comes from the National Bank's
// site, and no page is held up for that.

/** How the rate moved since the one before: "▲ 0.0030", "▼ 0.0004" — or that it did not. */
function trend(change: number | null): string | null {
  if (change === null) return null;
  if (Math.abs(change) < 0.00005) return "უცვლელია";
  return `${change > 0 ? "▲" : "▼"} ${formatRate(Math.abs(change))} წინა კურსთან`;
}

/** What stands under the rate: whose it is, the day it was set for where that is not today, and how it moved. */
function about(usd: UsdRate): string {
  if (usd.stale) return `ბანკთან კავშირი ვერ დამყარდა · ბოლო ცნობილი კურსი, ${formatDay(usd.setFor)}`;
  return ["ეროვნული ბანკი", usd.setFor !== usd.day && `დადგენილია ${formatDay(usd.setFor)}`, trend(usd.change)].filter(Boolean).join(" · ");
}

const TONE = "bg-emerald-100 text-emerald-900";
const LABEL = "დოლარის კურსი დღეს";

/** The rate as one of a page's headline numbers. */
export async function UsdRateStat() {
  const usd = await usdRateToday();
  if (!usd) return <Stat icon={DollarSign} tone={TONE} label={LABEL} value="—" detail="კურსი ვერ ჩაიტვირთა — სცადე მოგვიანებით" />;
  return <Stat icon={DollarSign} tone={TONE} label={LABEL} value={`${formatRate(usd.rate)} ₾`} detail={about(usd)} />;
}

/** What stands in the number's place while the rate is on its way. */
export function UsdRateStatWaiting() {
  return <Stat icon={DollarSign} tone={TONE} label={LABEL} value="…" detail="ეროვნული ბანკი" />;
}

/** The rate as a few words in a line of text: "1 $ = 2.5907 ₾". Nothing while it is not known. */
export async function UsdRateLine() {
  const usd = await usdRateToday();
  if (!usd) return null;
  return (
    <span className="whitespace-nowrap tabular-nums" title={about(usd)}>
      {" "}
      · 1 $ = {formatRate(usd.rate)} ₾
    </span>
  );
}
