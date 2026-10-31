/**
 * Grants or removes the admin role for an existing account (stored in app_metadata, which only
 * the secret key can change). The user must sign out and in again for it to take effect.
 *
 *   npm run set-admin -- --email=you@example.com
 *   npm run set-admin -- --email=you@example.com --remove
 */
import { createClient } from "@supabase/supabase-js";

async function main() {
  const args = process.argv.slice(2);
  const email = args
    .find((a) => a.startsWith("--email="))
    ?.slice("--email=".length)
    ?.toLowerCase();
  if (!email) throw new Error("Usage: --email=address [--remove]");
  const remove = args.includes("--remove");

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) {
      const { error: updateError } = await db.auth.admin.updateUserById(user.id, {
        app_metadata: { ...user.app_metadata, role: remove ? null : "admin" },
      });
      if (updateError) throw updateError;
      console.log(`${email}: admin ${remove ? "removed" : "granted"}. Sign out and in again.`);
      return;
    }
    if (data.users.length < 1000) break;
  }
  throw new Error(`No account with email ${email}. Register on the site first.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
