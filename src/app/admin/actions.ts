"use server";

import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { requireAdminClient } from "@/lib/admin/privileged";
import { logCacheRefresh } from "@/lib/admin/system";
import { readString } from "@/lib/auth/validation";
import { isEffectProfile } from "@/lib/catalog/effects";

/** Admin mutations. Each re-checks the role; RLS (is_admin) enforces it again in the database. */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function refresh() {
  updateTag("discovery");
}

function fail(context: string, error: { message: string } | null) {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function reviewCardTag(formData: FormData) {
  const db = await requireAdmin();
  const status = readString(formData, "status");
  if (!["approved", "rejected"].includes(status)) throw new Error("Invalid status");
  const { error } = await db
    .from("card_tags")
    .update({ status, reviewed_at: new Date().toISOString() })
    .eq("card_id", readString(formData, "card_id"))
    .eq("tag_id", Number(readString(formData, "tag_id")));
  fail("review", error);
  refresh();
}

export async function approveAllPending(formData: FormData) {
  const db = await requireAdmin();
  const cardIds = readString(formData, "card_ids").split(",").filter(Boolean).slice(0, 200);
  const { error } = await db
    .from("card_tags")
    .update({ status: "approved", reviewed_at: new Date().toISOString() })
    .eq("status", "pending")
    .in("card_id", cardIds);
  fail("bulk approve", error);
  refresh();
}

/** Sets the exact tag list of one card (manual tags, approved immediately). */
export async function setCardTags(formData: FormData) {
  const db = await requireAdmin();
  const cardId = readString(formData, "card_id");
  const selected = formData
    .getAll("tag_id")
    .map((v) => Number(v))
    .filter(Number.isInteger);
  const { data: current, error } = await db.from("card_tags").select("tag_id, status").eq("card_id", cardId);
  if (error || !current) throw new Error(`load tags: ${error?.message}`);
  const existing = new Map(current.map((t) => [t.tag_id, t.status]));
  const now = new Date().toISOString();

  // Unchecked tags are marked rejected (not deleted) so a later AI run cannot re-suggest them.
  const unchecked = current
    .filter((t) => !selected.includes(t.tag_id) && t.status !== "rejected")
    .map((t) => t.tag_id);
  const added = selected.filter((id) => !existing.has(id));
  const approved = selected.filter((id) => existing.has(id) && existing.get(id) !== "approved");

  if (unchecked.length)
    fail(
      "reject tags",
      (
        await db
          .from("card_tags")
          .update({ status: "rejected", reviewed_at: now })
          .eq("card_id", cardId)
          .in("tag_id", unchecked)
      ).error,
    );
  if (added.length)
    fail(
      "add tags",
      (
        await db.from("card_tags").insert(
          added.map((tag_id) => ({
            card_id: cardId,
            tag_id,
            source: "manual",
            status: "approved",
            reviewed_at: now,
          })),
        )
      ).error,
    );
  if (approved.length)
    fail(
      "approve tags",
      (
        await db
          .from("card_tags")
          .update({ status: "approved", reviewed_at: now })
          .eq("card_id", cardId)
          .in("tag_id", approved)
      ).error,
    );
  refresh();
}

export async function createTag(formData: FormData) {
  const db = await requireAdmin();
  const slug = readString(formData, "slug").trim();
  const name = readString(formData, "name_en").trim();
  if (!SLUG.test(slug) || !name || name.length > 40) throw new Error("Invalid tag");
  fail(
    "create tag",
    (
      await db
        .from("tags")
        .insert({ slug, name_en: name, description: readString(formData, "description").trim() || null })
    ).error,
  );
  refresh();
}

export async function deleteTag(formData: FormData) {
  const db = await requireAdmin();
  fail(
    "delete tag",
    (
      await db
        .from("tags")
        .delete()
        .eq("id", Number(readString(formData, "id")))
    ).error,
  );
  refresh();
}

export async function saveTheme(formData: FormData) {
  const db = await requireAdmin();
  const id = readString(formData, "id");
  const slug = readString(formData, "slug").trim();
  const title = readString(formData, "title").trim();
  if (!SLUG.test(slug) || !title || title.length > 60) throw new Error("Invalid theme");
  const row = {
    slug,
    title,
    description: readString(formData, "description").trim() || null,
    tag_slugs: formData
      .getAll("tag_slugs")
      .map(String)
      .filter((s) => SLUG.test(s)),
    active: readString(formData, "active") === "on",
    sort_order: Number(readString(formData, "sort_order")) || 0,
  };
  const result = id
    ? await db.from("themes").update(row).eq("id", Number(id))
    : await db.from("themes").insert(row);
  fail("save theme", result.error);
  refresh();
}

export async function updateSection(formData: FormData) {
  const db = await requireAdmin();
  const id = Number(readString(formData, "id"));
  const op = readString(formData, "op");
  const { data: sections, error } = await db
    .from("homepage_sections")
    .select("id, position, active")
    .order("position");
  if (error || !sections) throw new Error(`load sections: ${error?.message}`);
  const index = sections.findIndex((s) => s.id === id);
  if (index === -1) throw new Error("Unknown section");

  if (op === "toggle") {
    fail(
      "toggle",
      (await db.from("homepage_sections").update({ active: !sections[index].active }).eq("id", id)).error,
    );
  } else if (op === "up" || op === "down") {
    const other = sections[op === "up" ? index - 1 : index + 1];
    if (other) {
      // Re-number all positions so swaps stay consistent even if positions were equal.
      const order = sections.map((s) => s.id);
      [order[index], order[sections.indexOf(other)]] = [order[sections.indexOf(other)], order[index]];
      for (const [i, sectionId] of order.entries())
        fail(
          "reorder",
          (
            await db
              .from("homepage_sections")
              .update({ position: (i + 1) * 10 })
              .eq("id", sectionId)
          ).error,
        );
    }
  }
  refresh();
}

export async function updateIllustratorBio(formData: FormData) {
  const db = await requireAdmin();
  const bio = readString(formData, "bio_en").trim();
  if (bio.length > 600) throw new Error("Bio too long");
  fail(
    "bio",
    (
      await db
        .from("illustrators")
        .update({ bio_en: bio || null })
        .eq("slug", readString(formData, "slug"))
    ).error,
  );
  refresh();
}

/** Overrides the holo finish of one card ("auto" returns it to the import's rules). */
export async function setCardEffect(formData: FormData) {
  const db = await requireAdmin();
  const cardId = readString(formData, "card_id");
  const profile = readString(formData, "effect_profile");
  const note = readString(formData, "note").slice(0, 200) || null;
  if (profile === "auto") {
    fail("clear effect", (await db.from("card_effect_overrides").delete().eq("card_id", cardId)).error);
  } else {
    if (!isEffectProfile(profile)) throw new Error("Invalid effect profile");
    fail(
      "set effect",
      (
        await db
          .from("card_effect_overrides")
          .upsert({ card_id: cardId, effect_profile: profile, note, updated_at: new Date().toISOString() })
      ).error,
    );
  }
  // Revalidate only this card, its set, and list views rather than all ~20,000 cards.
  const { data: cardRow } = await db.from("cards").select("set_id").eq("id", cardId).maybeSingle();
  updateTag(`card:${cardId}`);
  if (cardRow?.set_id) updateTag(`set:${cardRow.set_id}`);
  updateTag("catalog-lists");
  await logCacheRefresh(await requireAdminClient(), "card effect");
  refresh();
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** An announced set, shown on the homepage as coming soon until its release date has passed. */
export async function addUpcomingRelease(formData: FormData) {
  const db = await requireAdmin();
  const name = readString(formData, "name_en").trim();
  const date = readString(formData, "release_date");
  if (!name || name.length > 80) throw new Error("Invalid name");
  if (!DATE.test(date)) throw new Error("Invalid date");
  const { error } = await db.from("upcoming_releases").insert({ name_en: name, release_date: date });
  fail("add upcoming release", error);
  refresh();
}

export async function deleteUpcomingRelease(formData: FormData) {
  const db = await requireAdmin();
  const { error } = await db
    .from("upcoming_releases")
    .delete()
    .eq("id", Number(readString(formData, "id")));
  fail("delete upcoming release", error);
  refresh();
}
