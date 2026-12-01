"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import type { FormState } from "@/app/actions/auth";

const PendingContext = createContext(false);

/**
 * A form bound to a server action that returns `{ error }` or `{ ok }`.
 * - On error, what the person typed is kept so they can fix it.
 * - On success, the form is cleared (unless `resetOnSuccess` is false); inside
 *   an <EditDialog> it also closes.
 * - `compact` is for small buttons in table rows and headers: the message floats
 *   beside the button (inside the card, which clips overflow) instead of pushing
 *   the row apart, and goes away on its own
 *   (or with its × button), so it never sits there after things have changed.
 */
export function ActionForm({
  action,
  children,
  className,
  confirm,
  compact = false,
  resetOnSuccess = true,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  /** Ask before submitting (for destructive actions). */
  confirm?: string;
  compact?: boolean;
  resetOnSuccess?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await action(prev, fd);
    if (!result?.error) {
      if (resetOnSuccess) formRef.current?.reset();
      formRef.current?.closest("dialog")?.close();
    }
    return result;
  }, undefined);

  // Each result object is new, so hiding one never hides the next.
  const [hidden, setHidden] = useState<FormState>(undefined);
  useEffect(() => {
    if (!state || !compact) return;
    const timer = setTimeout(() => setHidden(state), state.error ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [state, compact]);
  const shown = state && state !== hidden ? state : undefined;

  return (
    <form
      ref={formRef}
      className={compact ? `relative ${className ?? ""}` : className}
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
      {shown &&
        (compact ? (
          <div
            role={shown.error ? "alert" : "status"}
            className={`absolute top-1/2 right-full z-20 mr-2 flex w-64 -translate-y-1/2 items-start gap-2 rounded-lg border border-line bg-white px-3 py-2 text-left text-[13px] shadow-[0_4px_12px_rgba(24,24,27,0.12)] ${
              shown.error ? "text-missed-ink" : "text-posted-ink"
            }`}
          >
            <span className="flex-1 whitespace-pre-line">{shown.error ?? shown.ok}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setHidden(shown)}
              className="-mr-1 cursor-pointer px-1 text-subtle hover:text-ink"
            >
              ×
            </button>
          </div>
        ) : (
          <p
            role={shown.error ? "alert" : "status"}
            className={`mt-1 w-full basis-full text-sm whitespace-pre-line ${shown.error ? "text-missed-ink" : "text-posted-ink"}`}
          >
            {shown.error ?? shown.ok}
          </p>
        ))}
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
