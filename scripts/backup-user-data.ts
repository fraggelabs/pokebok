/**
 * Encrypted backup of all user data (accounts, profiles, collections, wishlists).
 * The card catalog is not included: it can always be re-imported from TCGdex.
 *
 *   npm run backup:user-data                      → .cache/backups/pokebok-users-YYYY-MM-DD.bin
 *   npm run backup:user-data -- --out=file.bin
 *   npm run backup:user-data -- --decrypt=file.bin → prints the JSON (to check or restore)
 *
 * Needs SUPABASE_SECRET_KEY and BACKUP_PASSPHRASE (keep the passphrase somewhere safe, outside
 * this computer; without it the backup cannot be read). Automated weekly runs live in the separate
 * private `pokebok-ops` repository.
 *
 * Restoring: passwords cannot be exported, so after a total loss users are re-created by email
 * and asked to reset their password; their collection and wishlist rows are then re-inserted.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { decryptBackup, encryptBackup } from "../src/lib/backup/crypto";

const args = process.argv.slice(2);
const arg = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

function passphrase(): string {
  const value = process.env.BACKUP_PASSPHRASE;
  if (!value) throw new Error("Set BACKUP_PASSPHRASE (in .env.local or as a GitHub Actions secret).");
  return value;
}

async function main() {
  const toDecrypt = arg("decrypt");
  if (toDecrypt) {
    process.stdout.write(decryptBackup(await readFile(toDecrypt), passphrase()).toString("utf8"));
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

  const users: { id: string; email: string | undefined; created_at: string; email_confirmed_at?: string }[] =
    [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(
      ...data.users.map((u) => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        email_confirmed_at: u.email_confirmed_at,
      })),
    );
    if (data.users.length < 1000) break;
  }

  async function all(table: string, columns: string) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from(table)
        .select(columns)
        .range(from, from + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }

  const backup = {
    format: "pokebok-user-data-v1",
    created_at: new Date().toISOString(),
    users,
    profiles: await all("profiles", "user_id, display_name, created_at, updated_at"),
    collection_items: await all("collection_items", "user_id, card_id, added_at"),
    wishlist_items: await all("wishlist_items", "user_id, card_id, added_at"),
  };

  const out =
    arg("out") ??
    path.join(process.cwd(), ".cache", "backups", `pokebok-users-${backup.created_at.slice(0, 10)}.bin`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, encryptBackup(Buffer.from(JSON.stringify(backup)), passphrase()));
  console.log(
    `Encrypted backup: ${path.relative(process.cwd(), out)} — ${users.length} users, ` +
      `${backup.collection_items.length} collection rows, ${backup.wishlist_items.length} wishlist rows`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
