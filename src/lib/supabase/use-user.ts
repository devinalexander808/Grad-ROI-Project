"use client";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { browserSupabase } from "./browser";

export type SignedIn =
  /** Sign-in isn't set up on this site. */
  | { state: "unavailable" }
  /** Still asking Supabase. */
  | { state: "checking" }
  | { state: "signed-out"; supabase: SupabaseClient }
  | { state: "signed-in"; supabase: SupabaseClient; user: User };

/**
 * Who is signed in, kept current as they sign in or out here or in another
 * tab. Shared by the nav, the save button and the saved paths page.
 */
export function useSignedInUser(): SignedIn {
  const supabase = browserSupabase();
  // undefined: not known yet; null: signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if (supabase === null) return;
    let live = true;
    supabase.auth.getUser().then(({ data }) => {
      if (live) setUser(data.user ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  if (supabase === null) return { state: "unavailable" };
  if (user === undefined) return { state: "checking" };
  if (user === null) return { state: "signed-out", supabase };
  return { state: "signed-in", supabase, user };
}
