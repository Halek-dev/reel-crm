import { and, asc, eq, or, sql, type AnyColumn } from "drizzle-orm";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { IconExternal } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { accounts, models, reelLists, reels, variants } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { handleLabel, ModelSwatch } from "@/lib/look";
import { param, type SearchParams } from "@/lib/params";
import { getTasks, reelLabel } from "@/lib/queries";
import { ukToday } from "@/lib/uktime";

const LIMIT = 20;

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, sp] = await Promise.all([requireUser(), searchParams]);
  const q = param(sp, "q").trim().replace(/^@/, "");
  const isAdmin = user.role === "admin";
  // % and _ are LIKE wildcards; escape them so "nova_g" finds handles with an underscore.
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const like = (col: AnyColumn) => sql<boolean>`${col} like ${pattern} escape '\\'`;

  const [accountHits, modelHits, reelHits, today] = q
    ? await Promise.all([
        db
          .select({
            id: accounts.id,
            handle: accounts.handle,
            active: accounts.active,
            variantId: variants.id,
            variantName: variants.name,
            modelId: models.id,
            modelName: models.name,
          })
          .from(accounts)
          .innerJoin(variants, eq(accounts.variantId, variants.id))
          .innerJoin(models, eq(variants.modelId, models.id))
          .where(like(accounts.handle))
          .orderBy(asc(accounts.handle))
          .limit(LIMIT),
        db.select().from(models).where(like(models.name)).orderBy(asc(models.name)).limit(LIMIT),
        db
          .select({ id: reels.id, title: reels.title, referenceLink: reels.referenceLink, listId: reels.listId, listName: reelLists.name })
          .from(reels)
          .innerJoin(reelLists, eq(reels.listId, reelLists.id))
          .where(and(eq(reels.archived, false), or(like(reels.title), like(reels.referenceLink))))
          .orderBy(asc(reels.title))
          .limit(LIMIT),
        getTasks({ date: ukToday() }),
      ])
    : [[], [], [], []];

  const todayByAccount = new Map(
    today.filter((t) => t.status !== "missed").map((t) => [t.accountId, t] as const),
  );
  const total = accountHits.length + modelHits.length + reelHits.length;

  return (
    <>
      <TopBar title="Search" meta={q ? <span className="text-muted">“{q}”</span> : undefined} />
      <main className="flex max-w-3xl flex-col gap-8 px-5 pt-6 pb-10 md:px-6">
        {!q ? (
          <p className="m-0 text-sm text-muted">Type an Instagram handle, a model or a reel name in the search box.</p>
        ) : total === 0 ? (
          <p className="m-0 text-sm text-muted">Nothing matches “{q}”.</p>
        ) : null}

        {modelHits.length > 0 && (
          <Section title="Models">
            {modelHits.map((m) => (
              <li key={m.id}>
                <Link href={`/?model=${m.id}`} className="flex h-11 items-center gap-2.5 px-4 text-sm font-medium hover:bg-[#fafafb]">
                  <ModelSwatch id={m.id} />
                  {m.name}
                  <span className="ml-auto text-[13px] font-normal text-subtle">Today’s board</span>
                </Link>
              </li>
            ))}
          </Section>
        )}

        {accountHits.length > 0 && (
          <Section title="Accounts">
            {accountHits.map((a) => {
              const task = todayByAccount.get(a.id);
              return (
                <li key={a.id}>
                  <Link
                    href={task ? `/?task=${task.id}` : `/?variant=${a.variantId}`}
                    className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 hover:bg-[#fafafb]"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium">{handleLabel(a.handle)}</span>
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-subtle">
                        <ModelSwatch id={a.modelId} />
                        {a.modelName} · {a.variantName}
                        {!a.active && " · paused"}
                      </span>
                    </span>
                    <span className="ml-auto flex items-center gap-2 text-[13px] text-muted">
                      {task ? (
                        <>
                          <span className="truncate">{reelLabel(task)}</span>
                          <StatusPill status={task.status} />
                        </>
                      ) : (
                        "No task today"
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </Section>
        )}

        {reelHits.length > 0 && (
          <Section title="Reels">
            {reelHits.map((r) => (
              <li key={r.id} className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm">
                {isAdmin ? (
                  <Link href={`/reels?list=${r.listId}`} className="font-medium hover:underline hover:underline-offset-2">
                    {reelLabel(r)}
                  </Link>
                ) : (
                  <span className="font-medium">{reelLabel(r)}</span>
                )}
                <span className="text-[13px] text-subtle">{r.listName} list</span>
                <a
                  href={r.referenceLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent-ink hover:underline hover:underline-offset-2"
                >
                  Reference
                  <IconExternal size={12} />
                </a>
                <CopyButton text={r.referenceLink} />
              </li>
            ))}
          </Section>
        )}
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="m-0 text-[13px] font-semibold text-muted">{title}</h2>
      <ul className="card m-0 list-none divide-y divide-hover overflow-hidden p-0">{children}</ul>
    </section>
  );
}
