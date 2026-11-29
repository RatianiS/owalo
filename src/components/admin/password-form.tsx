"use client";

import { useActionState, useEffect } from "react";
import { changePassword } from "@/app/admin/actions";
import type { PasswordState } from "@/app/admin/form-states";
import { inputClass, successBox } from "./styles";
import { Button, ErrorNote, Field } from "./ui";

const initial: PasswordState = {};

/** The three fields that change the admin's password. */
export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);

  // The session was issued anew under the new password. A full load makes the whole panel know it — the
  // line that asks for a new password is the layout's, and the action alone does not draw the layout again.
  useEffect(() => {
    if (!state.ok) return;
    const timer = window.setTimeout(() => window.location.reload(), 1200);
    return () => window.clearTimeout(timer);
  }, [state.ok]);

  return (
    <form action={action} className="max-w-md space-y-4">
      <Field label="მიმდინარე პაროლი">
        <input name="current" type="password" autoComplete="current-password" required maxLength={200} className={inputClass} />
      </Field>
      <Field label="ახალი პაროლი" hint="მინიმუმ 8 სიმბოლო. რაც უფრო გრძელია, მით უკეთესი.">
        <input name="next" type="password" autoComplete="new-password" minLength={8} maxLength={200} required className={inputClass} />
      </Field>
      <Field label="გაიმეორე ახალი პაროლი">
        <input name="repeat" type="password" autoComplete="new-password" minLength={8} maxLength={200} required className={inputClass} />
      </Field>

      {state.error && <ErrorNote>{state.error}</ErrorNote>}
      {state.ok && (
        <p role="status" className={successBox}>
          პაროლი შეიცვალა. სხვა მოწყობილობებზე გახსნილი სესიები დასრულდა.
        </p>
      )}

      <Button type="submit" look="primary" disabled={pending || state.ok}>
        {pending ? "ინახება…" : "პაროლის შეცვლა"}
      </Button>
    </form>
  );
}
