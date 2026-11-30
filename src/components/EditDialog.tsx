"use client";

import { useRef } from "react";
import { IconX } from "./icons";

/**
 * A button that opens a modal dialog. Put an <ActionForm> inside: it closes
 * the dialog itself after a successful save.
 */
export function EditDialog({
  label,
  title,
  children,
  buttonClassName = "btn-ghost",
}: {
  label: React.ReactNode;
  title: string;
  children: React.ReactNode;
  buttonClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={buttonClassName} onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-line bg-white p-0 text-left text-ink shadow-xl backdrop:bg-zinc-900/30"
        onClick={(e) => {
          // Click on the backdrop closes the dialog.
          if (e.target === ref.current) ref.current.close();
        }}
      >
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="m-0 text-base font-semibold">{title}</h2>
            <button type="button" className="btn-ghost px-2" aria-label="Close" onClick={() => ref.current?.close()}>
              <IconX size={14} />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}

/** A labelled form field; the label wraps the control so they stay linked. */
export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
