// The shop's Facebook Page, as `FB_PAGE_USERNAME` names it. Server code only: it reads the environment.

/**
 * What stands after m.me/ for the shop's Page — its username, or its numeric id
 * where it has none. The setting may be either of these or the Page's whole
 * address, pasted from the browser:
 *
 *   owalaspace · @owalaspace · https://www.facebook.com/owalaspace/
 *   https://www.facebook.com/profile.php?id=100012345678901
 *   https://www.facebook.com/people/Owala-Space/100012345678901/
 *
 * Null when nothing usable is set: the site then offers no Messenger links.
 */
export function facebookPage(): string | null {
  const setting = process.env.FB_PAGE_USERNAME?.trim().replace(/^@/, "");
  if (!setting) return null;
  if (!/[/.]/.test(setting)) return setting;

  try {
    const url = new URL(/^https?:\/\//i.test(setting) ? setting : `https://${setting}`);
    const parts = url.pathname.split("/").filter(Boolean);
    // A Page without a username is known by its number, which either address carries.
    const id = url.searchParams.get("id") ?? (parts[0] === "people" ? parts[2] : null);
    const name = id ?? (parts[0] === "profile.php" ? null : parts[0]);
    return name && /^[\w.-]+$/.test(name) ? name : null;
  } catch {
    return null;
  }
}

/** The address that opens a Messenger chat with the shop's Page, or null when the shop has none. */
export function messengerChat(): string | null {
  const page = facebookPage();
  return page ? `https://m.me/${encodeURIComponent(page)}` : null;
}
