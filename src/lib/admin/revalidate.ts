import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/data/catalog";

// The shop's pages are served from a cache, so that no visitor waits for the database. What the admin panel
// changes has to show on the site at once all the same: every server action that changes something ends
// with one of these.

/**
 * After a change to the catalogue: the site forgets what it knew of it. The next visitor of any page gets
 * that page built anew, from the database as it now is. The panel's own pages are drawn again as well.
 */
export function refreshCatalog(): void {
  revalidateTag(CATALOG_TAG);
  revalidatePath("/[lang]", "layout");
  revalidatePath("/admin", "layout");
}

/** After a change the shop's own pages do not show — an order, say: only the panel's pages are drawn again. */
export function refreshPanel(): void {
  revalidatePath("/admin", "layout");
}
