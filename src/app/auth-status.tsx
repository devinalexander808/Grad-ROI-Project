"use client";

import Link from "next/link";
import { useState } from "react";
import { useSignedInUser } from "@/lib/supabase/use-user";

/**
 * The right end of the nav: "Sign in", or the user's saved paths, their email
 * and "Sign out" (PLAN Build 6). Renders nothing until the browser knows
 * which, and nothing at all when sign-in isn't set up.
 */
export default function AuthStatus() {
  const auth = useSignedInUser();
  const [signingOut, setSigningOut] = useState(false);

  if (auth.state === "unavailable" || auth.state === "checking") return null;

  if (auth.state === "signed-out") {
    return (
      <Link
        href="/sign-in"
        className="ml-auto rounded-md px-2.5 py-1 text-sm text-ink-secondary hover:bg-plane hover:text-ink"
      >
        Sign in
      </Link>
    );
  }

  const email = auth.user.email ?? "Signed in";
  return (
    <span className="ml-auto flex min-w-0 items-center gap-1 text-sm">
      <Link
        href="/paths"
        className="shrink-0 rounded-md px-2.5 py-1 text-ink-secondary hover:bg-plane hover:text-ink"
      >
        Your paths
      </Link>
      <span className="truncate px-1 text-ink-secondary" title={email}>
        {email}
      </span>
      <button
        type="button"
        disabled={signingOut}
        className="shrink-0 rounded-md px-2.5 py-1 text-ink-secondary hover:bg-plane hover:text-ink disabled:opacity-50"
        onClick={async () => {
          setSigningOut(true);
          await auth.supabase.auth.signOut();
          setSigningOut(false);
        }}
      >
        Sign out
      </button>
    </span>
  );
}
