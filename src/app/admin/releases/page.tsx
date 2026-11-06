import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { formatReleaseDate } from "@/lib/catalog/display";
import { addUpcomingRelease, deleteUpcomingRelease } from "../actions";
import { AdminSkeleton, Panel, SubmitButton, input } from "../ui";

export default function AdminReleases() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminReleasesContent />
    </Suspense>
  );
}

async function AdminReleasesContent() {
  const db = await requireAdmin();
  const { data: releases } = await db
    .from("upcoming_releases")
    .select("id, name_en, release_date")
    .order("release_date");
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Upcoming releases</h1>
      <p className="max-w-2xl text-sm text-text-muted">
        Announced sets, shown as coming soon in the Latest sets panel on the homepage. A release disappears
        from the homepage by itself on its release day; by then TCGdex usually lists the set and it appears
        among the latest sets.
      </p>

      <Panel title="Add a release">
        <form action={addUpcomingRelease} className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs text-text-subtle">
            Set name
            <input name="name_en" required maxLength={80} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            Release date
            <input name="release_date" type="date" required className={input} />
          </label>
          <SubmitButton>Add</SubmitButton>
        </form>
      </Panel>

      <Panel title="Releases">
        {releases?.length ? (
          <ul className="divide-y divide-border">
            {releases.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className={r.release_date <= today ? "text-text-subtle" : ""}>
                  {r.name_en}{" "}
                  <span className="text-sm text-text-subtle">
                    {formatReleaseDate(r.release_date)}
                    {r.release_date <= today && " (released, no longer shown)"}
                  </span>
                </span>
                <form action={deleteUpcomingRelease}>
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton variant="quiet">Remove</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-muted">No releases yet.</p>
        )}
      </Panel>
    </div>
  );
}
