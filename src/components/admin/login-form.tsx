"use client";

import { useActionState, useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { login } from "@/app/admin/actions";
import type { LoginState } from "@/app/admin/form-states";
import { Wordmark } from "@/components/header/wordmark";
import { cn } from "@/lib/cn";
import { card, inputClass } from "./styles";
import { Button, ErrorNote, Field } from "./ui";

const initial: LoginState = {};

/** What every /admin address shows until the visitor has signed in. */
export function LoginForm() {
  const [state, action, pending] = useActionState(login, initial);

  // Signed in → the page is loaded again, in full. The layout that drew this form is not drawn anew by the
  // action itself — a production build keeps showing the form —, and a full load always draws it.
  useEffect(() => {
    if (state.ok) window.location.reload();
  }, [state.ok]);

  const busy = pending || state.ok === true;

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Wordmark className="text-[32px]" />
          <h1 className="mt-4 text-2xl font-bold">ადმინ პანელი</h1>
          <p className="mt-1 text-sm text-slate">შესასვლელად შეიყვანე მომხმარებელი და პაროლი.</p>
        </div>

        <form action={action} className={cn(card, "space-y-4 p-5 sm:p-6")}>
          <Field label="მომხმარებელი">
            <input
              name="username"
              defaultValue={state.username}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              required
              maxLength={60}
              className={inputClass}
            />
          </Field>
          <Field label="პაროლი">
            <input name="password" type="password" autoComplete="current-password" required maxLength={200} className={inputClass} />
          </Field>
          {state.error && <ErrorNote>{state.error}</ErrorNote>}
          <Button type="submit" look="primary" size="lg" wide disabled={busy}>
            {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
            {state.ok ? "შედიხარ…" : pending ? "მოწმდება…" : "შესვლა"}
          </Button>
        </form>
      </div>
    </main>
  );
}
