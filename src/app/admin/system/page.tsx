import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import { requireAdminClient } from "@/lib/admin/privileged";
import { cardCount } from "@/lib/catalog/display";
import { getSystemStatus, type Run } from "@/lib/admin/system";
import { systemResult } from "@/lib/admin/system-result";
import { groupEffectChanges, planEffectChanges } from "@/lib/catalog/apply-effects";
import { AdminSkeleton, Panel } from "../ui";
import { applyEffects, importNow, refreshCacheNow } from "./actions";
import { RunButton } from "./run-button";

// The import can take as long as the nightly job, whose limit this matches.
export const maxDuration = 300;

const REASONS: Record<string, string> = {
  button: "the button on this page",
  import: "an import",
  "effect update": "an effect update",
  "card effect": "a change to a card's effect",
};

const stamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Stockholm",
});
const when = (iso: string | null | undefined) => (iso ? stamp.format(new Date(iso)) : "Never");

export default function AdminSystem({ searchParams }: PageProps<"/admin/system">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminSystemContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminSystemContent({
  searchParams,
}: {
  searchParams: PageProps<"/admin/system">["searchParams"];
}) {
  const db = await requireAdminClient();
  const [params, status] = await Promise.all([searchParams, getSystemStatus(db)]);
  const result = systemResult(params);
  const missing = status.cards.listed - status.cards.withImage;
  const cacheReason = REASONS[String(status.cache?.stats?.reason)];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">System</h1>
      <p className="max-w-2xl text-sm text-text-muted">
        How the site&apos;s automatic jobs are doing, and buttons to run them now. All times are Swedish time.
      </p>

      {result && (
        <p
          role="status"
          className={`rounded-corner border px-4 py-3 text-sm ${result.tone === "error" ? "border-red-700/60 text-red-700 dark:border-red-400/60 dark:text-red-300" : "border-border-strong"}`}
        >
          {result.message}
        </p>
      )}

      <Panel title="Status">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
          <Row label="Last import">
            <RunSummary run={status.sync} />
            {status.sync?.status === "succeeded" && status.logoSets.length > 0 && (
              <p className="mt-1 text-text-muted">New logo from TCGdex: {status.logoSets.join(", ")}</p>
            )}
            {status.sync?.status === "succeeded" && status.importedSets.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-text-muted">
                {status.importedSets.map((set) => (
                  <li key={set.id}>
                    {set.name} <span className="font-mono text-xs">{set.id}</span>: {cardCount(set.cards)},{" "}
                    {set.withImage === 0
                      ? "no images at TCGdex yet (hidden until they come)"
                      : set.withImage < set.cards
                        ? `${set.withImage.toLocaleString("en")} with an image`
                        : "all with an image"}
                  </li>
                ))}
                {status.deferredSets > 0 && (
                  <li>
                    {status.deferredSets === 1 ? "1 more set" : `${status.deferredSets} more sets`} left for
                    the next run
                  </li>
                )}
              </ul>
            )}
          </Row>
          <Row label="Last cache refresh">
            {when(status.cache?.startedAt)}
            {cacheReason && ` (${cacheReason})`}
          </Row>
          <Row label="Last effect update">{when(status.effects?.startedAt)}</Row>
          <Row label="Last price update">{when(status.prices.updatedAt)}</Row>
          <Row label="Cards">
            {status.cards.listed.toLocaleString("en")} listed, {status.cards.withImage.toLocaleString("en")}{" "}
            with an image
            {missing > 0 && `, ${missing.toLocaleString("en")} hidden without one`}
          </Row>
          <Row label="Cards with a price">{status.prices.withValue.toLocaleString("en")}</Row>
          <Row label="Cards with a Cardmarket link">{status.prices.withLink.toLocaleString("en")}</Row>
        </dl>
      </Panel>

      <Panel title="Cache">
        <p className="mb-4 max-w-2xl text-sm text-text-muted">
          Card pages and lists are saved so that they load fast, for a week or more. Refreshing makes them
          read the database again, and each page then counts against Vercel&apos;s free quota when it is next
          visited, so use this when something has changed and doesn&apos;t show. Pages can also refresh one by
          one, which isn&apos;t shown here. Prices are always fresh and don&apos;t need this.
        </p>
        <form action={refreshCacheNow}>
          <RunButton pendingLabel="Refreshing…">Refresh the cache</RunButton>
        </form>
      </Panel>

      <Panel title="New cards and images">
        <p className="mb-4 max-w-2xl text-sm text-text-muted">
          Looks for new sets, and for sets whose cards or images have changed at TCGdex. This runs by itself
          every night. It takes up to about 1,500 cards at a time, and refreshes the cache if it imported
          anything. It can take a few minutes.
        </p>
        <form action={importNow}>
          <RunButton pendingLabel="Importing…">Import now</RunButton>
        </form>
      </Panel>

      <Panel title="Card effects">
        <p className="mb-4 max-w-2xl text-sm text-text-muted">
          Works out each card&apos;s holo effect from the site&apos;s rules again, which is needed after the
          rules change. Effects you have set by hand on a card are kept. You see the list before anything
          changes, and the cache refreshes afterwards if any card changed.
        </p>
        {params.effects === "preview" ? (
          <Suspense fallback={<p className="text-sm text-text-muted">Checking every card…</p>}>
            <EffectPreview />
          </Suspense>
        ) : (
          <Link
            href="/admin/system?effects=preview"
            prefetch={false}
            className={buttonClasses("secondary", "sm")}
          >
            Check for changes
          </Link>
        )}
      </Panel>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-text-subtle">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function RunSummary({ run }: { run: Run | null }) {
  if (!run) return "Never";
  if (run.status === "failed")
    return (
      <span className="text-red-700 dark:text-red-300">
        {when(run.startedAt)}, failed{run.error ? `: ${run.error.slice(0, 200)}` : ""}
      </span>
    );
  if (run.status === "running") return `${when(run.startedAt)}, still running or stopped early`;
  const cards = Number(run.stats?.importedCards ?? 0);
  const logos = Array.isArray(run.stats?.logoSets) ? run.stats.logoSets.length : 0;
  const none = logos ? "no new cards" : "nothing new";
  return `${when(run.startedAt)}, ${cards ? `${cards.toLocaleString("en")} cards imported` : none}`;
}

async function EffectPreview() {
  const { cards, changes } = await planEffectChanges(await requireAdminClient());
  if (!changes.length)
    return <p className="text-sm">No cards need changing, out of {cards.toLocaleString("en")} checked.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">
        {changes.length.toLocaleString("en")} of {cards.toLocaleString("en")} cards would change:
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-text-subtle">
            <tr>
              <th className="py-2 pr-4 font-medium">Cards</th>
              <th className="py-2 pr-4 font-medium">Set</th>
              <th className="py-2 pr-4 font-medium">Rarity</th>
              <th className="py-2 pr-4 font-medium">Effect</th>
              <th className="py-2 font-medium">For example</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {groupEffectChanges(changes).map((group) => (
              <tr key={`${group.setId}|${group.rarityCode}|${group.to}|${group.from}`}>
                <td className="py-2 pr-4">{group.cards.length}</td>
                <td className="py-2 pr-4 font-mono text-xs">{group.setId}</td>
                <td className="py-2 pr-4">{group.rarityCode ?? "None"}</td>
                <td className="py-2 pr-4 whitespace-nowrap">
                  {group.from} → {group.to}
                </td>
                <td className="py-2">
                  {group.cards.slice(0, 2).map((card, i) => (
                    <span key={card.id}>
                      {i > 0 && ", "}
                      <Link href={`/cards/${encodeURIComponent(card.id)}`} className="link">
                        {card.name}
                      </Link>
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form action={applyEffects}>
        <input type="hidden" name="expected" value={changes.length} />
        <RunButton pendingLabel="Updating…">
          {changes.length === 1 ? "Update 1 card" : `Update ${changes.length.toLocaleString("en")} cards`}
        </RunButton>
      </form>
    </div>
  );
}
