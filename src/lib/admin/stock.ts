import "server-only";
import { getDb } from "@/lib/mongodb";
import { ORDERS, type StoredOrder } from "@/lib/orders";
import { lotKey, roundMoney } from "@/lib/stock";
import { NO_USE, OPEN_STATUSES, byAge, expensesOf, freeOf, purchasesOf, readStock, type Lot, type LotUse } from "@/lib/stock-db";
import { dayInGeorgia, optionsLabel } from "./format";
import type { ShelfItem, StockLevel, StockMove, StockTotals, WaitingLine } from "./types";

// The shop's stock as the admin panel shows it: for every variant, how many pieces were bought and what has
// become of them, and the journal of what moved when.
//
// No count is kept anywhere (`src/lib/stock-db.ts`): the figures and the journal alike are read off the
// purchases, the orders that took pieces, and the losses — three reads side by side.

/** The newest movements a variant's journal shows; older ones are only counted. */
const MOVES_SHOWN = 40;

type Level = StockLevel & { cost: number };

/**
 * Everything the stock screen shows: every variant the shop has bought or an open order waits for, the sums
 * over all of them, and the lines of open orders that still lack pieces.
 */
export async function stockOverview(): Promise<{ levels: StockLevel[]; totals: StockTotals; waiting: WaitingLine[] }> {
  const db = await getDb();
  const [purchases, orders, losses] = await Promise.all([
    purchasesOf(db).find({}).sort({ seq: 1 }).toArray(),
    db
      .collection<StoredOrder>(ORDERS)
      .find(
        { $or: [{ status: { $in: OPEN_STATUSES } }, { status: "sold", items: { $elemMatch: { "stock.0": { $exists: true } } } }] },
        { projection: { number: 1, seq: 1, status: 1, "customer.name": 1, orderedAt: 1, createdAt: 1, completedAt: 1, items: 1 } },
      )
      .sort({ seq: 1 })
      .toArray(),
    expensesOf(db).find({ "stock.lots.0": { $exists: true } }).toArray(),
  ]);

  const levels = new Map<string, Level>();
  const levelOf = (entry: { variantId: string; handle: string; sku: string; title: string; options: Record<string, string>; image: string }): Level => {
    const known = levels.get(entry.variantId);
    if (known) return known;
    const label = optionsLabel(entry.options);
    const level: Level = {
      variantId: entry.variantId,
      handle: entry.handle,
      sku: entry.sku,
      title: entry.title,
      label,
      image: entry.image,
      purchased: 0,
      free: 0,
      reserved: 0,
      coming: 0,
      sold: 0,
      lost: 0,
      valueGel: 0,
      short: 0,
      moves: [],
      search: `${entry.title} ${label} ${entry.sku}`.toLowerCase(),
      cost: 0,
    };
    levels.set(entry.variantId, level);
    return level;
  };

  // What came in: every line of every purchase, a lot.
  const lots = new Map<string, { variantId: string; quantity: number; unitCostGel: number; arrived: boolean }>();
  for (const purchase of purchases) {
    const arrived = purchase.arrivedAt !== null;
    for (const line of purchase.lines) {
      lots.set(lotKey(purchase._id, line.lineId), { variantId: line.variantId, quantity: line.quantity, unitCostGel: line.unitCostGel, arrived });
      const level = levelOf(line);
      level.purchased += line.quantity;
      level.moves.push({
        day: dayInGeorgia(purchase.arrivedAt ?? purchase.purchasedAt),
        quantity: line.quantity,
        kind: arrived ? "arrived" : "coming",
        text: purchase.number,
        href: `/admin/stock/purchases/${purchase._id.toHexString()}`,
      });
    }
  }

  // What went out: to the orders — spoken for while they are open, sold once they are — and to the losses.
  const uses = new Map<string, LotUse>();
  const usageOf = (key: string) => {
    const use = uses.get(key) ?? { ...NO_USE };
    uses.set(key, use);
    return use;
  };
  const waiting: WaitingLine[] = [];
  for (const order of orders) {
    const sold = order.status === "sold";
    const orderId = order._id.toHexString();
    for (const item of order.items) {
      let taken = 0;
      for (const take of item.stock ?? []) {
        const key = lotKey(take.purchaseId, take.lineId);
        const lot = lots.get(key);
        if (!lot) continue;
        taken += take.quantity;
        usageOf(key)[sold ? "sold" : "reserved"] += take.quantity;
        levels.get(lot.variantId)?.moves.push({
          day: dayInGeorgia(sold ? (order.completedAt ?? order.orderedAt ?? order.createdAt) : (order.orderedAt ?? order.createdAt)),
          quantity: -take.quantity,
          kind: sold ? "sold" : "reserved",
          text: `${order.number} · ${order.customer.name}`,
          href: `/admin/orders/${orderId}`,
        });
      }
      const short = item.quantity - taken;
      if (sold || short <= 0 || !item.lineId || !item.variantId) continue;
      levelOf({ ...item, variantId: item.variantId }).short += short;
      waiting.push({
        key: `${orderId}:${item.lineId}`,
        orderId,
        lineId: item.lineId,
        number: order.number,
        customerName: order.customer.name,
        orderedAt: dayInGeorgia(order.orderedAt ?? order.createdAt),
        variantId: item.variantId,
        handle: item.handle,
        sku: item.sku,
        title: item.title,
        label: optionsLabel(item.options),
        image: item.image,
        short,
      });
    }
  }
  for (const loss of losses) {
    for (const take of loss.stock?.lots ?? []) {
      const key = lotKey(take.purchaseId, take.lineId);
      const lot = lots.get(key);
      if (!lot) continue;
      usageOf(key).lost += take.quantity;
      levels.get(lot.variantId)?.moves.push({
        day: dayInGeorgia(loss.date),
        quantity: -take.quantity,
        kind: "lost",
        text: loss.note ? `ზარალი · ${loss.note}` : "ზარალი",
        href: "/admin/finance/expenses",
      });
    }
  }

  // What is left of each lot, and what that is worth at its cost.
  const totals: StockTotals = { free: 0, reserved: 0, coming: 0, sold: 0, lost: 0, short: 0, valueGel: 0, comingGel: 0 };
  let comingTetri = 0;
  for (const [key, lot] of lots) {
    const level = levels.get(lot.variantId);
    if (!level) continue;
    const use = uses.get(key) ?? NO_USE;
    const owned = lot.quantity - use.sold - use.lost;
    if (lot.arrived) {
      level.free += freeOf(lot, use);
      level.reserved += use.reserved;
    } else {
      level.coming += owned;
      comingTetri += Math.round(owned * lot.unitCostGel * 100);
    }
    level.sold += use.sold;
    level.lost += use.lost;
    level.cost += Math.round(owned * lot.unitCostGel * 100);
  }

  const list = [...levels.values()].map(({ cost, moves, ...level }): StockLevel => {
    totals.free += level.free;
    totals.reserved += level.reserved;
    totals.coming += level.coming;
    totals.sold += level.sold;
    totals.lost += level.lost;
    totals.short += level.short;
    totals.valueGel += cost;
    // Newest first; movements of one day keep the order they happened in, the latest on top.
    const newest = moves.map((move, index) => ({ move, index })).sort((a, b) => b.move.day.localeCompare(a.move.day) || b.index - a.index);
    return { ...level, valueGel: cost / 100, moves: newest.slice(0, MOVES_SHOWN).map(({ move }): StockMove => move) };
  });
  totals.valueGel = roundMoney(totals.valueGel / 100);
  totals.comingGel = roundMoney(comingTetri / 100);

  // What the shop has to hand comes first, then what is spoken for or on its way, then what is only missing.
  const weight = (level: StockLevel) => (level.free > 0 ? 0 : level.reserved + level.coming > 0 ? 1 : level.short > 0 ? 2 : 3);
  list.sort((a, b) => weight(a) - weight(b) || a.title.localeCompare(b.title) || a.label.localeCompare(b.label));
  return { levels: list, totals, waiting };
}

/**
 * The variants the shop has pieces of that nobody has a claim on — on the shelf or on their way —, with what
 * the piece that would go next cost: what a loss can be written off from.
 */
export async function shelfItems(): Promise<ShelfItem[]> {
  const { lots, uses } = await readStock(await getDb());
  const items = new Map<string, ShelfItem>();
  for (const lot of [...lots.values()].sort(byAge)) {
    const free = freeOf(lot, uses.get(lot.key));
    if (free <= 0) continue;
    const known = items.get(lot.variantId);
    if (known) known.free += free;
    else items.set(lot.variantId, { variantId: lot.variantId, sku: lot.sku, title: lot.title, label: optionsLabel(lot.options), image: lot.image, free, unitCostGel: lot.unitCostGel });
  }
  return [...items.values()].sort((a, b) => a.title.localeCompare(b.title) || a.label.localeCompare(b.label));
}

/** The lots of one variant with pieces free, in the order they are handed out — and how many each has. */
export function freeLots(lots: Map<string, Lot>, uses: Map<string, LotUse>, variantId: string, own: Map<string, number> = new Map()): { lot: Lot; free: number }[] {
  return [...lots.values()]
    .filter((lot) => lot.variantId === variantId)
    .sort(byAge)
    .map((lot) => ({ lot, free: freeOf(lot, uses.get(lot.key)) + (own.get(lot.key) ?? 0) }))
    .filter(({ free }) => free > 0);
}
