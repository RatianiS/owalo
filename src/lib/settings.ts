import "server-only";
import type { Db } from "mongodb";

// What the shop has set for the whole site: one document of the `settings` collection. Until the admin panel
// writes it, there is none — and every setting has the value the site had before settings existed.

const SETTINGS = "settings";
const SHOP_ID = "shop";

export type ShopSettings = {
  /**
   * Whether what is out of stock — neither at Owala nor on the shop's own shelf — stays on the site, marked
   * as sold out. A model can say otherwise for itself (`ProductDoc.soldOut`).
   */
  showSoldOut: boolean;
};

export const DEFAULT_SETTINGS: ShopSettings = { showSoldOut: true };

type SettingsDoc = Partial<ShopSettings> & { _id: string; updatedAt?: Date };

export async function readSettings(db: Db): Promise<ShopSettings> {
  const doc = await db.collection<SettingsDoc>(SETTINGS).findOne({ _id: SHOP_ID }, { projection: { _id: 0, updatedAt: 0 } });
  return { showSoldOut: typeof doc?.showSoldOut === "boolean" ? doc.showSoldOut : DEFAULT_SETTINGS.showSoldOut };
}

export async function writeSettings(db: Db, change: Partial<ShopSettings>): Promise<void> {
  await db.collection<SettingsDoc>(SETTINGS).updateOne({ _id: SHOP_ID }, { $set: { ...change, updatedAt: new Date() } }, { upsert: true });
}
