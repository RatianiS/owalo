import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { container, quietButton } from "@/components/catalog/styles";
import { Questions } from "@/components/product/product-details";
import { helpQuestions } from "@/data/content";
import { isLocale, localePath, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { ALL, collectionPath } from "@/lib/catalog";
import { cn } from "@/lib/cn";

type Props = { params: Promise<{ lang: string }> };

const PATH = "/faq";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { help } = getMessages(lang);

  return {
    title: `${help.title} — Owala Space`,
    description: help.description,
    alternates: {
      canonical: localePath(lang, PATH),
      languages: Object.fromEntries(locales.map((locale) => [locale, localePath(locale, PATH)])),
    },
  };
}

/**
 * What people ask about Owala's bottles and mugs in general — what they are made
 * of, what may go inside, how they are washed. The questions are those of Owala's
 * own help page that are about the products; the answers are the shop's own
 * (`help` in `src/data/product-content.json`).
 */
export default async function FaqPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const messages = getMessages(lang);
  const { help } = messages;
  const questions = helpQuestions(lang);

  return (
    <div className={cn(container, "pb-20")}>
      <div className="mx-auto max-w-3xl">
        <h1 className="pt-8 pb-3 text-center text-[30px] leading-tight font-bold text-graphite md:pt-10 md:text-[38px]">
          {help.title}
        </h1>
        <p className="text-center text-balance text-slate">{help.lead}</p>
        {questions.length > 0 && <Questions questions={questions} className="mt-8" />}
        <p className="mt-8 text-center text-sm text-slate">{help.products}</p>
        <p className="mt-4 text-center">
          <Link href={localePath(lang, collectionPath(ALL))} className={quietButton}>
            {messages.nav.shopAll}
          </Link>
        </p>
      </div>
    </div>
  );
}
