// Putting a text on the clipboard: the code of a product, which a visitor writes to the shop.

/** Puts a text on the clipboard. False where the browser would not take it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // A page that is not served over https has no clipboard to write to — the site as a phone sees it on a
    // computer in the same room, for one. The older way still works there.
    return copyTextAtOnce(text);
  }
}

/**
 * The older way of copying: the text is put on the page for a moment, out of sight, selected there and copied
 * as any selection is. Unlike the newer way it is done by the time it answers. Selecting leaves the keyboard
 * focus where it is, which a field to copy from would not.
 */
function copyTextAtOnce(text: string): boolean {
  const selection = window.getSelection();
  if (!selection) return false;
  const holder = document.createElement("span");
  holder.textContent = text;
  holder.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none;white-space:pre;-webkit-user-select:text;user-select:text";
  document.body.append(holder);
  const range = document.createRange();
  range.selectNodeContents(holder);
  selection.removeAllRanges();
  selection.addRange(range);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    selection.removeAllRanges();
    holder.remove();
  }
}

/**
 * Copies a text on a click that leads away: a link that opens another tab, or another app. The text has to be
 * on the clipboard before the page loses the screen, and only the older way is done at once — the newer one
 * answers later, and a browser may turn down a page that is no longer in front. So the older way goes first;
 * the newer is asked as well, for the browser that has dropped the older, and not waited for.
 */
export function copyTextOnLeaving(text: string): void {
  copyTextAtOnce(text);
  try {
    void navigator.clipboard.writeText(text).catch(() => {});
  } catch {
    // No clipboard to write to, as on a page without https: the older way was the only one.
  }
}
