// Writes the grid's filters into the address — at a pace browsers put up with.
//
// Safari refuses the 101st history write within ten seconds with an error, and
// the router repeats every write of ours: the error would be thrown inside it
// and take the page down. An arrow key held down over the sort options gets
// there in under two seconds. So the writes are metered: a burst goes through
// at once, after that one write per `REFILL`; what comes in between waits, and
// only its last state is written. That is at most 10 + 10 s / 400 ms = 35
// writes in any ten seconds — 70 of the 100 calls.

const BURST = 10;
const REFILL = 400;

/** Writes that may still go through at once. */
let allowance = BURST;
let meteredAt = 0;
/** A query that waits for its turn, and the page it is meant for. */
let waiting: { path: string; query: string } | null = null;
let timer: number | undefined;

const written = () => window.location.search.slice(1);

/** The query the address holds — or is about to: a write that still waits counts as made. */
export function currentQuery(): string {
  return waiting?.path === window.location.pathname ? waiting.query : written();
}

/** Replaces the query of the page's address; the history gains no entry. */
export function writeQuery(query: string): void {
  waiting = { path: window.location.pathname, query };
  if (timer === undefined) flush();
}

function flush(): void {
  timer = undefined;
  const next = waiting;
  if (!next) return;

  // Nothing to do where the address says it already — or where the visitor has left for another page.
  if (next.path !== window.location.pathname || next.query === written()) {
    waiting = null;
    return;
  }

  const now = performance.now();
  allowance = Math.min(BURST, allowance + (now - meteredAt) / REFILL);
  meteredAt = now;
  if (allowance < 1) {
    timer = window.setTimeout(flush, REFILL);
    return;
  }

  allowance -= 1;
  waiting = null;
  window.history.replaceState(null, "", `${next.path}${next.query && `?${next.query}`}${window.location.hash}`);
}
