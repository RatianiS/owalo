import Link from "next/link";
import type { ReactNode } from "react";
import { allModels, collectionHandles, getCategory } from "@/data/catalog";
import { localePath, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { categoryName } from "@/i18n/options";
import { collectionPath, productPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { messengerChat } from "@/lib/facebook-page";
import { focusRing } from "./header/styles";
import { Wordmark } from "./header/wordmark";
import { LanguageSwitch } from "./language-switch";

// A link of a column. On phones the links stand 40px apart for a fingertip, from `md` up as close as Owala's;
// the ::after fills the gaps between them, so that all of it can be pressed.
const columnLink = cn(
  "relative mt-5 block pr-2 text-sm text-ink after:absolute after:inset-x-0 after:-inset-y-2.5 hover:underline",
  "md:mt-[15px] md:after:-inset-y-[7.5px]",
  focusRing,
);

/**
 * The footer of owalalife.com with the shop's own contents: columns of links — the collections, the models,
 * the way to write to the shop —, the shop's name over the small print, and the band with the languages.
 */
export function SiteFooter({ locale }: { locale: Locale }) {
  const messages = getMessages(locale);
  const { footer } = messages;
  // The shop's Facebook Page; without one there is nobody to message.
  const chat = messengerChat();

  return (
    <footer>
      <div className="mx-auto mt-[60px] w-[calc(100%-40px)] max-w-[1180px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          <Column title={footer.categories}>
            {collectionHandles.map((handle) => (
              <li key={handle}>
                <Link href={localePath(locale, collectionPath(handle))} className={columnLink}>
                  {categoryName(handle, messages, getCategory(handle)?.title)}
                </Link>
              </li>
            ))}
          </Column>
          <Column title={footer.models}>
            {allModels.map((model) => (
              <li key={model.handle}>
                {/* Not fetched ahead: every product page there is, on every page of the site. */}
                <Link href={localePath(locale, productPath(model.handle))} prefetch={false} className={columnLink}>
                  {model.title}
                </Link>
              </li>
            ))}
          </Column>
          {chat && (
            <Column title={footer.contact}>
              <li>
                <a
                  href={chat}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={columnLink}
                >
                  {footer.messenger}
                </a>
              </li>
            </Column>
          )}
        </div>

        <div className="mt-[35px] mb-6 flex flex-col items-center gap-4 md:mb-2.5 md:flex-row md:gap-8">
          <Wordmark className="text-2xl" />
          <div className="text-center text-xs text-slate md:text-left">
            <p>© {new Date().getFullYear()} Owala Space</p>
            <p className="mt-1">{footer.note}</p>
          </div>
        </div>
      </div>

      <LanguageSwitch look="bar" />
    </footer>
  );
}

/** A column of the footer: a heading — large and light on phones, small and firm from `md` up, as Owala sets it — over its links. */
function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-xl text-graphite md:mb-[19px] md:text-base md:font-semibold">{title}</h2>
      <ul>{children}</ul>
    </div>
  );
}
