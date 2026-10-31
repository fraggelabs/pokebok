import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardImage } from "@/components/cards/card-image";
import { requireAdmin } from "@/lib/admin/auth";
import { cardDisplayName } from "@/lib/catalog/display";
import { setCardTags } from "../../actions";
import { AdminSkeleton, SubmitButton } from "../../ui";

// A sample id lets Next.js prerender the static shell (header with the current path); the admin
// content itself always renders per request behind requireAdmin().
export function generateStaticParams() {
  return [{ id: "SV2a-001" }];
}

export default function CardTagsPage({ params }: PageProps<"/admin/cards/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CardTagEditor params={params} />
    </Suspense>
  );
}

async function CardTagEditor({ params }: { params: PageProps<"/admin/cards/[id]">["params"] }) {
  const db = await requireAdmin();
  const id = decodeURIComponent((await params).id);
  const [{ data: card }, { data: tags }, { data: current }] = await Promise.all([
    db.from("cards").select("id, name_en, name_ja, card_images(base_url)").eq("id", id).maybeSingle(),
    db.from("tags").select("id, name_en").order("name_en"),
    db.from("card_tags").select("tag_id, status, source").eq("card_id", id),
  ]);
  if (!card) notFound();
  const status = new Map(current?.map((t) => [t.tag_id, t]) ?? []);
  const name = cardDisplayName({ nameEn: card.name_en, nameJa: card.name_ja });

  return (
    <div className="grid gap-10 md:grid-cols-[16rem_1fr]">
      <Link href={`/cards/${card.id}`}>
        <CardImage
          baseUrl={card.card_images[0]?.base_url ?? null}
          alt={name}
          nameJa={card.name_ja}
          sizes="256px"
        />
      </Link>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{name}</h1>
        <p className="font-mono text-sm text-text-subtle">{card.id}</p>
        <form action={setCardTags} className="mt-8">
          <input type="hidden" name="card_id" value={card.id} />
          <fieldset>
            <legend className="text-sm font-medium">Artwork tags</legend>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tags?.map((t) => {
                const s = status.get(t.id);
                return (
                  <label key={t.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="tag_id"
                      value={t.id}
                      defaultChecked={s?.status === "approved" || s?.status === "pending"}
                      className="accent-accent"
                    />
                    {t.name_en}
                    {s && s.status !== "approved" && (
                      <span className="text-xs text-text-subtle">
                        ({s.status}, {s.source})
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <p className="mt-4 text-xs text-text-subtle">
            Checked tags are saved as approved. Unchecked suggestions are marked rejected.
          </p>
          <div className="mt-6">
            <SubmitButton>Save tags</SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
