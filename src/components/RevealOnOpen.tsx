"use client";

import { useEffect, useRef } from "react";

/**
 * On narrow screens the task panel sits above the list, so opening a task
 * from further down would leave the panel off-screen. Scroll it into view
 * whenever a different task is opened (not after actions on the same task).
 */
export function RevealOnOpen({ id }: { id: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(width < 64rem)").matches) return;
    ref.current?.closest("aside")?.scrollIntoView({ block: "start" });
  }, [id]);
  return <span ref={ref} hidden />;
}
