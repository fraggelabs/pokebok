import Link from "next/link";
import { Suspense } from "react";
import { CardImage } from "@/components/cards/card-image";
import { requireAdmin } from "@/lib/admin/auth";
import { cardDisplayName } from "@/lib/catalog/display";
import { approveAllPending, reviewCardTag } from "../actions";
import { AdminSkeleton, SubmitButton } from "../ui";

export default function ReviewPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ReviewQueue />
    </Suspense>
  );
}

type PendingRow = {
  card_id: string;
  tag_id: number;
  source: string;
  confidence: number | null;
  tags: { name_en: string };
  cards: { id: string; name_en: string | null; name_ja: string; card_images: { base_url: string }[] };
};

async function ReviewQueue() {
  const db = await requireAdmin();
  const { data, error } = await db
    .from("card_tags")
    .select(
      "card_id, tag_id, source, confidence, tags!inner(name_en), cards!inner(id, name_en, name_ja, card_images(base_url))",
    )
    .eq("status", "pending")
    .order("created_at")
    .limit(120);
  if (error) throw new Error(error.message);

  const byCard = new Map<string, PendingRow[]>();
  for (const row of data as unknown as PendingRow[])
    byCard.set(row.card_id, [...(byCard.get(row.card_id) ?? []), row]);
  const cards = [...byCard.values()].slice(0, 30);

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">Tag review</h1>
      <p className="mt-2 max-w-2xl text-sm text-text-muted">
        AI-suggested tags are hidden until approved. Approve tags that clearly match the artwork; reject the
        rest so they are never suggested again.
      </p>

      {cards.length === 0 ? (
        <p className="mt-10 text-text-muted">Nothing to review.</p>
      ) : (
        <>
          <form action={approveAllPending} className="mt-6">
            <input type="hidden" name="card_ids" value={cards.map((c) => c[0].card_id).join(",")} />
            <SubmitButton>Approve all {cards.reduce((n, c) => n + c.length, 0)} shown</SubmitButton>
          </form>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((rows) => {
              const card = rows[0].cards;
              const name = cardDisplayName({ nameEn: card.name_en, nameJa: card.name_ja });
              return (
                <li key={card.id} className="flex gap-4 rounded-xl border border-border bg-surface p-4">
                  <Link href={`/cards/${card.id}`} className="w-28 shrink-0">
                    <CardImage
                      baseUrl={card.card_images[0]?.base_url ?? null}
                      alt={name}
                      nameJa={card.name_ja}
                      sizes="112px"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="font-mono text-xs text-text-subtle">{card.id}</p>
                    <ul className="mt-3 space-y-2">
                      {rows.map((r) => (
                        <li key={r.tag_id} className="flex items-center justify-between gap-2 text-sm">
                          <span>
                            {r.tags.name_en}
                            <span className="ml-1 text-xs text-text-subtle">
                              {r.source}
                              {r.confidence !== null && ` · ${Math.round(r.confidence * 100)}%`}
                            </span>
                          </span>
                          <span className="flex gap-1">
                            {(["approved", "rejected"] as const).map((status) => (
                              <form key={status} action={reviewCardTag}>
                                <input type="hidden" name="card_id" value={r.card_id} />
                                <input type="hidden" name="tag_id" value={r.tag_id} />
                                <input type="hidden" name="status" value={status} />
                                <SubmitButton variant="quiet">
                                  {status === "approved" ? "Approve" : "Reject"}
                                </SubmitButton>
                              </form>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
