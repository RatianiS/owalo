"use client";

import { useCallback, useState } from "react";
import type { ActionResult } from "@/lib/admin/types";

/**
 * Runs a screen's server actions one at a time: says while one is under way, keeps the words of one that
 * failed, and — when the session has run out — loads the page again, which brings up the sign-in form.
 *
 * `run` resolves to what the action handed back, or to null when it did not go through.
 */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <Data,>(action: () => Promise<ActionResult<Data>>): Promise<{ data?: Data } | null> => {
    setPending(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) return { data: result.data };
      if (result.unauthorized) window.location.reload();
      setError(result.error);
      return null;
    } catch {
      setError("დაფიქსირდა შეცდომა. შეამოწმე კავშირი და სცადე თავიდან.");
      return null;
    } finally {
      setPending(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { pending, error, run, clearError };
}
