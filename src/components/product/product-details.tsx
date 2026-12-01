"use client";

import Link from "next/link";
import { Fragment } from "react";
import { ArrowUpRight, Check, ChevronDown, FileText } from "lucide-react";
import { format } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { AXES, inchesToCm, type LocalContent } from "@/lib/content";
import { useI18n } from "../i18n-provider";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** The model a special edition's style is, with what the shop says about it. */
export type ModelDetails = { title: string; href: string; content: LocalContent; guide: string | null };

type ProductDetailsProps = {
  /** What the shop says about the product itself; null where nothing has been written yet. */
  content: LocalContent | null;
  /** Owala's usage or care guide for it, a PDF. */
  guide: string | null;
  /** For a special edition: the model of the style on show. */
  model: ModelDetails | null;
};

/**
 * The part of a product page under its photos, where Owala's page has its tabs
 * and questions: what the thing is, its features, measurements, care — in the
 * shop's own words. A special edition is told in two parts: the collection, then
 * the model its style on show is.
 */
export function ProductDetails({ content, guide, model }: ProductDetailsProps) {
  const { messages } = useI18n();
  const labels = messages.product.details;
  if (!content && !model) return null;

  return (
    <div className="mx-auto w-full max-w-[1264px] px-4 md:px-8">
      {content && (
        <section aria-labelledby="product-about" className="py-10 lg:py-14">
          <Facts headingId="product-about" heading={labels.about} content={content} guide={guide} />
        </section>
      )}
      {model && (
        <section aria-labelledby="product-model" className="border-t border-line py-10 lg:py-14">
          <Facts
            headingId="product-model"
            heading={format(labels.model, { model: model.title })}
            content={model.content}
            guide={model.guide}
            link={{ href: model.href, text: labels.modelLink }}
          />
        </section>
      )}
    </div>
  );
}

type FactsProps = {
  headingId: string;
  heading: string;
  content: LocalContent;
  guide: string | null;
  /** Where more of it is: the model's own page. */
  link?: { href: string; text: string };
};

/** One product's texts: the description and features on the left, what is measured and minded on the right, the questions below. */
function Facts({ headingId, heading, content, guide, link }: FactsProps) {
  const { locale, messages } = useI18n();
  const labels = messages.product.details;
  const { units } = messages;
  // Georgian writes its decimals with a comma.
  const number = (value: number) => (locale === "ka" ? String(value).replace(".", ",") : String(value));
  const aside = content.dimensions.length > 0 || content.specs.length > 0 || content.care.length > 0 || content.notes.length > 0 || guide;

  return (
    <>
      <div className={cn("grid gap-x-16 gap-y-8", aside && "lg:grid-cols-2")}>
        <div>
          <h2 id={headingId} className="text-2xl font-bold text-balance md:text-[28px]">
            {heading}
          </h2>
          <p className="mt-4 text-pretty">{content.description}</p>
          {link && (
            <Link href={link.href} className={cn("mt-4 inline-flex items-center gap-1.5 rounded-sm font-bold hover:underline", focusRing)}>
              {link.text}
              <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          )}
          {content.features.length > 0 && (
            <>
              <h3 className="mt-8 text-lg font-bold">{labels.features}</h3>
              <ul className="mt-3 space-y-2">
                {content.features.map((feature) => (
                  <li key={feature} className="flex gap-2.5">
                    <Check aria-hidden className="mt-1 size-4 shrink-0 text-harbor" strokeWidth={3} />
                    {feature}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {aside && (
          <div className="space-y-8">
            {(content.dimensions.length > 0 || content.specs.length > 0) && (
              <div>
                <h3 className="text-lg font-bold">{content.dimensions.length > 0 ? labels.dimensions : labels.specs}</h3>
                <dl className="mt-3 divide-y divide-line border-y border-line">
                  {content.dimensions.map((dimension) => {
                    const sides = AXES.flatMap((axis) => (dimension[axis] === undefined ? [] : [{ axis, inches: dimension[axis] }]));
                    return (
                      <div key={dimension.label} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-2.5">
                        <dt className="min-w-24 font-bold">{dimension.label}</dt>
                        <dd className="min-w-0 flex-[1_1_14rem]">
                          {sides.map(({ axis, inches }, index) => (
                            // A side stays in one piece; the line may break between two of them.
                            <Fragment key={axis}>
                              {index > 0 && " · "}
                              <span className="whitespace-nowrap">
                                {labels[axis]} {number(inchesToCm(inches))} {units.cm}
                              </span>
                            </Fragment>
                          ))}{" "}
                          {/* As Owala gives them. */}
                          <span className="text-sm whitespace-nowrap text-slate">
                            ({sides.map(({ inches }) => number(inches)).join(" × ")} {units.inch})
                          </span>
                        </dd>
                      </div>
                    );
                  })}
                  {content.specs.map((row) => (
                    <div key={row.name} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-2.5">
                      <dt className="min-w-24 font-bold">{row.name}</dt>
                      <dd className="min-w-0 flex-[1_1_14rem]">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {(content.care.length > 0 || guide) && (
              <div>
                <h3 className="text-lg font-bold">{labels.care}</h3>
                <Lines lines={content.care} />
                {guide && (
                  <a
                    href={guide}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn("mt-3 inline-flex items-center gap-2 rounded-sm text-sm font-bold hover:underline", focusRing)}
                  >
                    <FileText aria-hidden className="size-4 shrink-0" />
                    {labels.guide}
                  </a>
                )}
              </div>
            )}

            {content.notes.length > 0 && (
              <div>
                <h3 className="text-lg font-bold">{labels.notes}</h3>
                <Lines lines={content.notes} />
              </div>
            )}
          </div>
        )}
      </div>

      {content.faq.length > 0 && (
        <div className="mt-10">
          <h3 className="text-lg font-bold">{labels.faq}</h3>
          <Questions questions={content.faq} className="mt-3" />
        </div>
      )}
    </>
  );
}

/** Instructions or remarks, one to a line. */
function Lines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-steel">
      {lines.map((line) => (
        <li key={line} className="text-pretty">
          {line}
        </li>
      ))}
    </ul>
  );
}

/** Questions that open onto their answers, one under another with a hairline between, as Owala's are. */
export function Questions({ questions, className }: { questions: { question: string; answer: string }[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-line border-y border-line", className)}>
      {questions.map((entry) => (
        <details key={entry.question} className="group">
          <summary
            className={cn(
              "flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-bold [&::-webkit-details-marker]:hidden",
              focusRing,
            )}
          >
            {entry.question}
            <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <p className="max-w-3xl pb-5 text-pretty">{entry.answer}</p>
        </details>
      ))}
    </div>
  );
}
