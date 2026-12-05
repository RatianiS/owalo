import Link from "next/link";
import type { ReactNode } from "react";
import { getCatalog } from "@/data/catalog";
import { localePath, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { categoryName } from "@/i18n/options";
import { collectionPath, productPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { SOCIALS } from "@/lib/shop";
import { focusRing } from "./header/styles";
import { Wordmark } from "./header/wordmark";
import { LanguageSwitch } from "./language-switch";
import { SocialIcon } from "./social-icon";

// A link of a column. On phones the links stand 40px apart for a fingertip, from `md` up as close as Owala's;
// the ::after fills the gaps between them, so that all of it can be pressed.
const columnLink = cn(
  "relative mt-5 block pr-2 text-sm text-ink after:absolute after:inset-x-0 after:-inset-y-2.5 hover:underline",
  "md:mt-[15px] md:after:-inset-y-[7.5px]",
  focusRing,
);

/**
 * The footer of owalalife.com with the shop's own contents: columns of links — the collections, the
 * models, the questions page and the shop's pages on Instagram and Facebook —, the shop's name over the
 * small print, and the band with the languages.
 */
export async function SiteFooter({ locale }: { locale: Locale }) {
  const messages = getMessages(locale);
  const { footer } = messages;
  const { allModels, collectionPages, getCategory } = await getCatalog();

  return (
    <footer>
      <div className="mx-auto mt-[60px] w-[calc(100%-40px)] max-w-[1180px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          <Column title={footer.categories}>
            {collectionPages.map((handle) => (
              <li key={handle}>
                <Link href={localePath(locale, collectionPath(handle))} className={columnLink}>
                  {categoryName(handle, messages, getCategory(handle)?.title)}
                </Link>
              </li>
            ))}
          </Column>
          {/* Every product page there is, on every page of the site — so none is fetched ahead. What holds a drink
              fills one column, the bags and accessories another: together they would run twice as long as the rest. */}
          <Column title={footer.models}>
            {allModels
              .filter((model) => model.kind === "drinkware")
              .map((model) => (
                <li key={model.handle}>
                  <Link href={localePath(locale, productPath(model.handle))} prefetch={false} className={columnLink}>
                    {model.title}
                  </Link>
                </li>
              ))}
          </Column>
          <Column title={footer.extras}>
            {allModels
              .filter((model) => model.kind !== "drinkware")
              .map((model) => (
                <li key={model.handle}>
                  <Link href={localePath(locale, productPath(model.handle))} prefetch={false} className={columnLink}>
                    {model.title}
                  </Link>
                </li>
              ))}
          </Column>
          {/* The last column holds two short lists, one under the other: a fifth column would start a row of its own. */}
          <div className="space-y-8">
            <Column title={footer.help}>
              <li>
                <Link href={localePath(locale, "/faq")} className={columnLink}>
                  {messages.help.title}
                </Link>
              </li>
            </Column>
            <Column title={footer.contact}>
              {SOCIALS.map((social) => (
                <li key={social.id}>
                  <a href={social.page} target="_blank" rel="noopener noreferrer" className={columnLink}>
                    <SocialIcon id={social.id} className="mr-2 inline-block size-4 align-[-3px]" />
                    {social.name}
                  </a>
                </li>
              ))}
            </Column>
          </div>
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
