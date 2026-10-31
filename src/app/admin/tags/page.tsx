import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { createTag, deleteTag } from "../actions";
import { AdminSkeleton, Panel, SubmitButton, input } from "../ui";

export default function TagsAdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <TagsAdmin />
    </Suspense>
  );
}

async function TagsAdmin() {
  const db = await requireAdmin();
  const [{ data: tags }, { data: links }] = await Promise.all([
    db.from("tags").select("id, slug, name_en, description").order("name_en"),
    db.from("card_tags").select("tag_id, status"),
  ]);
  const count = (id: number, status: string) =>
    links?.filter((l) => l.tag_id === id && l.status === status).length ?? 0;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Tags</h1>
      <p className="max-w-2xl text-sm text-text-muted">
        Tags describe what an illustration shows. To tag a specific card, open it on the site and choose “Edit
        tags”.
      </p>

      <Panel title="New tag">
        <form action={createTag} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            Name
            <input name="name_en" required maxLength={40} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-subtle">
            URL slug
            <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" className={input} />
          </label>
          <label className="flex min-w-64 flex-1 flex-col gap-1 text-xs text-text-subtle">
            Description
            <input name="description" maxLength={300} className={input} />
          </label>
          <SubmitButton>Create</SubmitButton>
        </form>
      </Panel>

      <Panel title="All tags">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-text-subtle">
            <tr>
              <th className="py-2 font-normal">Tag</th>
              <th className="py-2 font-normal">Approved</th>
              <th className="py-2 font-normal">Pending</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tags?.map((t) => (
              <tr key={t.id}>
                <td className="py-2.5">
                  <a href={`/tags/${t.slug}`} className="hover:underline">
                    {t.name_en}
                  </a>
                  <span className="ml-2 font-mono text-xs text-text-subtle">{t.slug}</span>
                </td>
                <td>{count(t.id, "approved")}</td>
                <td>{count(t.id, "pending")}</td>
                <td className="text-right">
                  <form action={deleteTag}>
                    <input type="hidden" name="id" value={t.id} />
                    <SubmitButton variant="quiet">Delete</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
