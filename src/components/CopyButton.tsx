"use client";

import { useEffect, useState } from "react";
import { IconCheck, IconCopy } from "./icons";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some browsers block the clipboard API (e.g. without a secure context); fall back.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/** One-click copy for a reel's reference link, shown beside the link. */
export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1600);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={async (e) => {
        e.stopPropagation();
        setState((await copyText(text)) ? "copied" : "failed");
      }}
      className={`relative inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-hover ${
        state === "copied" ? "text-posted-ink" : "text-subtle hover:text-ink"
      }`}
    >
      {state === "copied" ? <IconCheck size={14} /> : <IconCopy size={14} />}
      <span
        aria-live="polite"
        className={
          state === "idle"
            ? "sr-only"
            : `pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap text-white`
        }
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Couldn’t copy" : ""}
      </span>
    </button>
  );
}
