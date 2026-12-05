import type { ReactNode } from "react";
import type { Messages } from "@/i18n/messages";
import { formatRich } from "@/i18n/rich";
import { cn } from "@/lib/cn";
import { SOCIALS } from "@/lib/shop";
import { focusRingOnDark } from "./header/styles";

/**
 * The line above the header while the shop takes no orders on the site: how to order instead — pick a product
 * and write its code to the shop. The two places to write to are links in the sentence itself.
 */
export function OrderNotice({ messages }: { messages: Messages }) {
  const links: Record<string, ReactNode> = {};
  for (const social of SOCIALS) {
    links[social.id] = (
      <a
        href={social.chat}
        target="_blank"
        rel="noopener noreferrer"
        // The ::after makes the whole height of the line a place to press, not only the letters.
        className={cn(
          "relative rounded-sm whitespace-nowrap underline underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-2 hover:no-underline",
          focusRingOnDark,
        )}
      >
        {messages.notice.on[social.id]}
      </a>
    );
  }

  return (
    <p className="bg-navy px-4 py-2 text-center text-[13px] leading-snug font-bold text-balance text-white sm:text-sm">
      {formatRich(messages.notice.byCode, links)}
    </p>
  );
}
