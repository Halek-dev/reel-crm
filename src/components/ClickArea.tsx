"use client";

import { useRouter } from "next/navigation";

/**
 * A table row or block that opens `href` when clicked anywhere except on its
 * own links, buttons and fields. Keyboard users use the row's main link.
 */
export function ClickArea({
  as = "tr",
  href,
  className,
  children,
}: {
  as?: "tr" | "div";
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const Tag = as;
  return (
    <Tag
      className={`${className ?? ""} ${href ? "cursor-pointer" : ""}`}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        if (!href) return;
        if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label, form")) return;
        if (window.getSelection()?.toString()) return;
        router.push(href, { scroll: false });
      }}
    >
      {children}
    </Tag>
  );
}
