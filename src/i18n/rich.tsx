import { Fragment, type ReactNode } from "react";

/**
 * `format` for a text in which a part is more than text — a link in the middle of a sentence:
 * formatRich("write to us on {page}.", { page: <a href="…">Instagram</a> }). A name without a value stays as
 * it is written.
 */
export function formatRich(template: string, values: Record<string, ReactNode>): ReactNode {
  // Split by a pattern with a group, a text gives its own parts at the even places and the names at the odd ones.
  return template.split(/\{(\w+)\}/).map((part, index) => (
    <Fragment key={index}>{index % 2 === 0 ? part : part in values ? values[part] : `{${part}}`}</Fragment>
  ));
}
