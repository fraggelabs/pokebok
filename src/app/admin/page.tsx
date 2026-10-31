import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { saveTheme, updateIllustratorBio, updateSection } from "./actions";
import { AdminSkeleton, Panel, SubmitButton, input } from "./ui";

const SECTION_LABELS: Record<string, string> = {
  weekly_theme: "Weekly theme",
  featured_illustrator: "Featured illustrator",
  latest_sets: "Latest sets",
  latest_cards: "Latest cards",
  recommendations: "Cards you might like (signed-in users)",
};

export default function AdminHome() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminHomeContent />
    </Suspense>
  );
}

async function AdminHomeContent() {
  const db = await requireAdmin();
  const [{ data: sections }, { data: themes }, { data: tags }, { count: pending }] = await Promise.all([
    db.from("homepage_sections").select("id, kind, position, active").order("position"),
    db
      .from("themes")
      .select("id, slug, title, description, tag_slugs, active, sort_order")
      .order("sort_order"),
    db.from("tags").select("slug, name_en").order("name_en"),
    db.from("card_tags").select("card_id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Homepage &amp; themes</h1>
      {!!pending && (
        <p className="text-sm text-text-muted">
          {pending} AI tag suggestions are waiting in{" "}
          <a href="/admin/review" className="underline underline-offset-4">
            Tag review
          </a>
          .
        </p>
      )}

      <Panel title="Homepage sections">
        <p className="mb-4 text-sm text-text-muted">
          Shown top to bottom. Hidden sections are kept but not shown.
        </p>
        <ol className="divide-y divide-border">
          {sections?.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className={s.active ? "" : "text-text-subtle line-through"}>
                {SECTION_LABELS[s.kind] ?? s.kind}
              </span>
              <span className="flex gap-2">
                {(["up", "down", "toggle"] as const).map((op) => (
                  <form key={op} action={updateSection}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="op" value={op} />
                    <button
                      type="submit"
                      disabled={(op === "up" && i === 0) || (op === "down" && i === sections.length - 1)}
                      className="rounded-full border border-border-strong px-3 py-1 text-xs hover:bg-surface-sunken disabled:opacity-40"
                    >
                      {op === "toggle" ? (s.active ? "Hide" : "Show") : op === "up" ? "Move up" : "Move down"}
                    </button>
                  </form>
                ))}
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="Themes">
        <p className="mb-4 text-sm text-text-muted">
          A theme shows every approved card with any of its tags. Active themes with at least 5 cards rotate
          weekly on the homepage.
        </p>
        <div className="space-y-3">
          {[...(themes ?? []), null].map((theme) => (
            <details key={theme?.id ?? "new"} className="rounded-lg border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">
                {theme ? `${theme.title}${theme.active ? "" : " (inactive)"}` : "+ New theme"}
              </summary>
              <form action={saveTheme} className="mt-4 grid gap-3 sm:grid-cols-2">
                {theme && <input type="hidden" name="id" value={theme.id} />}
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  Title
                  <input name="title" defaultValue={theme?.title} required maxLength={60} className={input} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  URL slug
                  <input
                    name="slug"
                    defaultValue={theme?.slug}
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    className={input}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-subtle sm:col-span-2">
                  Description
                  <textarea
                    name="description"
                    defaultValue={theme?.description ?? ""}
                    maxLength={300}
                    rows={2}
                    className={input}
                  />
                </label>
                <fieldset className="sm:col-span-2">
                  <legend className="text-xs text-text-subtle">Tags</legend>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {tags?.map((t) => (
                      <label key={t.slug} className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          name="tag_slugs"
                          value={t.slug}
                          defaultChecked={theme?.tag_slugs.includes(t.slug)}
                          className="accent-accent"
                        />
                        {t.name_en}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={theme?.active ?? true}
                    className="accent-accent"
                  />
                  Active
                </label>
                <label className="flex items-center gap-2 text-xs text-text-subtle">
                  Order
                  <input
                    name="sort_order"
                    type="number"
                    defaultValue={theme?.sort_order ?? 100}
                    className={`${input} w-24`}
                  />
                </label>
                <div className="sm:col-span-2">
                  <SubmitButton>{theme ? "Save theme" : "Create theme"}</SubmitButton>
                </div>
              </form>
            </details>
          ))}
        </div>
      </Panel>

      <Panel title="Illustrator introduction">
        <p className="mb-4 text-sm text-text-muted">
          Shown when the illustrator is featured. Leave empty to use the automatic summary.
        </p>
        <form action={updateIllustratorBio} className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            Illustrator URL slug (e.g. miki-kudo)
            <input name="slug" required className={`${input} max-w-xs`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            Introduction
            <textarea name="bio_en" maxLength={600} rows={3} className={input} />
          </label>
          <div>
            <SubmitButton>Save introduction</SubmitButton>
          </div>
        </form>
      </Panel>
    </div>
  );
}
