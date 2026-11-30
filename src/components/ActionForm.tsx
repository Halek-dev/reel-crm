"use client";

import { createContext, startTransition, useActionState, useContext, useRef } from "react";
import type { FormState } from "@/app/actions/auth";

const PendingContext = createContext(false);

/**
 * A form bound to a server action that returns `{ error }` or `{ ok }`.
 * - On error, what the person typed is kept so they can fix it.
 * - On success, the form is cleared; inside an <EditDialog> it also closes.
 */
export function ActionForm({
  action,
  children,
  className,
  confirm,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  /** Ask before submitting (for destructive actions). */
  confirm?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await action(prev, fd);
    if (!result?.error) {
      formRef.current?.reset();
      formRef.current?.closest("dialog")?.close();
    }
    return result;
  }, undefined);
  return (
    <form
      ref={formRef}
      className={className}
      // If clicked before scripts load, never put field values in the URL.
      method="post"
      onSubmit={(e) => {
        // Submit manually so React doesn't auto-clear the form on errors.
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
      {state?.error && <p className="mt-1 w-full basis-full text-sm whitespace-pre-line text-missed-ink">{state.error}</p>}
      {state?.ok && <p className="mt-1 w-full basis-full text-sm text-posted-ink">{state.ok}</p>}
    </form>
  );
}

export function SubmitButton({
  children,
  className = "btn-primary",
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button className={className} disabled={pending} title={title}>
      {pending ? "Saving…" : children}
    </button>
  );
}
