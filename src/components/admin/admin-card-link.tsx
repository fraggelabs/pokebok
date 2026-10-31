"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** "Edit tags" shortcut on card pages, shown only to admins (the admin pages re-check on the server). */
export function AdminCardLink({ cardId }: { cardId: string }) {
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .auth.getClaims()
      .then(({ data }) => {
        const role = (data?.claims?.app_metadata as { role?: string } | undefined)?.role;
        if (!cancelled) setAdmin(role === "admin");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!admin) return null;
  return (
    <Link
      href={`/admin/cards/${encodeURIComponent(cardId)}`}
      className="mt-6 inline-block text-xs text-text-subtle underline underline-offset-4 hover:text-text"
    >
      Edit tags (admin)
    </Link>
  );
}
