/** The bar at the top of every page: where you are, plus the page's actions. */
export function TopBar({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
        <h1 className="m-0 text-sm font-semibold">{title}</h1>
        {meta && (
          <>
            <span className="text-faint" aria-hidden="true">
              /
            </span>
            {meta}
          </>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
