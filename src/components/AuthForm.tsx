"use client";

import { startTransition, useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

export function AuthForm({
  action,
  submitLabel,
  showName = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  showName?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      className="space-y-4"
      // Server action as the form action: sign-in works even before the page's
      // scripts have loaded (and never puts the password in the address bar).
      action={formAction}
      onSubmit={(e) => {
        // Once loaded, submit manually so a failed sign-in keeps the email typed.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      {showName && (
        <div>
          <label className="label" htmlFor="name">
            Your name
          </label>
          <input className="input" id="name" name="name" required autoComplete="name" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">
          Email
        </label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">
          Password
        </label>
        <input
          className="input"
          id="password"
          name="password"
          type="password"
          required
          autoComplete={showName ? "new-password" : "current-password"}
        />
      </div>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full py-2" disabled={pending}>
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
