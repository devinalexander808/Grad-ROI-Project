/**
 * Live check that row level security keeps saved paths private (PLAN Build
 * 6b). Not part of the app or `npm test`: it talks to the real Supabase
 * project.
 *
 *   npx tsx scripts/verify-path-isolation.ts
 *
 * Creates two throwaway users with the secret key (admin API, server-side
 * only), signs each in with the publishable key exactly as the browser does,
 * and checks that user B can neither see nor change user A's saved paths, and
 * that a signed-out visitor sees nothing. Both users are deleted at the end,
 * pass or fail; their rows go with them (on delete cascade).
 *
 * Needs SUPABASE_URL, SUPABASE_SECRET_KEY and
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local. Keys are never printed.
 */

import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const TABLE = "saved_paths";
const SAMPLE = {
  version: 1,
  selection: {
    soc: "132051",
    title: "Financial analyst",
    stateFips: "06",
    stateName: "California",
    stateMedian: 109110,
    year: 2025,
  },
  program: null,
  study: null,
};

const results: { ok: boolean; check: string; detail?: string }[] = [];
function check(ok: boolean, name: string, detail?: string) {
  results.push({ ok, check: name, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

async function signedIn(
  url: string,
  publishable: string,
  email: string,
  password: string,
): Promise<SupabaseClient> {
  const client = createClient(url, publishable, noSession);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in ${email}: ${error.message}`);
  return client;
}

async function main() {
  process.loadEnvFile(".env.local");
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !secret || !publishable) {
    throw new Error(
      "Needs SUPABASE_URL, SUPABASE_SECRET_KEY and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  const admin = createClient(url, secret, noSession);
  const tag = randomBytes(4).toString("hex");
  const people = ["a", "b"].map((who) => ({
    email: `pathfinder-rls-${who}-${tag}@example.com`,
    password: randomBytes(18).toString("base64url"),
    id: "",
  }));

  try {
    for (const person of people) {
      const { data, error } = await admin.auth.admin.createUser({
        email: person.email,
        password: person.password,
        email_confirm: true, // no email is sent
      });
      if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
      person.id = data.user.id;
      console.log(`Created throwaway user ${person.email}`);
    }
    const [a, b] = people;
    const asA = await signedIn(url, publishable, a.email, a.password);
    const asB = await signedIn(url, publishable, b.email, b.password);
    const anon = createClient(url, publishable, noSession);

    // A saves a path.
    const inserted = await asA
      .from(TABLE)
      .insert({ user_id: a.id, name: "A's private path", selection: SAMPLE })
      .select("id,created_at,updated_at")
      .single();
    check(!inserted.error && !!inserted.data, "A can save a path", inserted.error?.message);
    const pathId = inserted.data?.id as string;

    const ownList = await asA.from(TABLE).select("id");
    check(ownList.data?.length === 1, "A sees exactly their own path", `${ownList.data?.length} rows`);

    // B can't see it.
    const bList = await asB.from(TABLE).select("id");
    check(!bList.error && bList.data?.length === 0, "B's list is empty", `${bList.data?.length} rows`);
    const bById = await asB.from(TABLE).select("id").eq("id", pathId);
    check(bById.data?.length === 0, "B can't read A's path by its id", `${bById.data?.length} rows`);

    // B can't change it.
    const bUpdate = await asB.from(TABLE).update({ name: "hijacked" }).eq("id", pathId).select("id");
    check(bUpdate.data?.length === 0, "B's update of A's path changes no rows", `${bUpdate.data?.length} rows`);
    const bDelete = await asB.from(TABLE).delete().eq("id", pathId).select("id");
    check(bDelete.data?.length === 0, "B's delete of A's path removes no rows", `${bDelete.data?.length} rows`);
    const afterB = await asA.from(TABLE).select("name").eq("id", pathId).single();
    check(afterB.data?.name === "A's private path", "A's path is unchanged after B's attempts", afterB.data?.name);

    // B can't plant a row in A's name.
    const forged = await asB.from(TABLE).insert({ user_id: a.id, name: "forged", selection: SAMPLE });
    check(!!forged.error, "B can't save a path as A", forged.error?.code ?? "insert succeeded");

    // A signed-out visitor sees and saves nothing.
    const anonList = await anon.from(TABLE).select("id");
    check(anonList.data?.length === 0 || !!anonList.error, "A signed-out visitor sees no paths", `${anonList.data?.length ?? anonList.error?.code} rows`);
    const anonInsert = await anon.from(TABLE).insert({ user_id: a.id, name: "anon", selection: SAMPLE });
    check(!!anonInsert.error, "A signed-out visitor can't save a path", anonInsert.error?.code ?? "insert succeeded");

    // The database refuses bad rows, whoever sends them.
    const blank = await asA.from(TABLE).insert({ user_id: a.id, name: "   ", selection: SAMPLE });
    check(!!blank.error, "A blank name is refused", blank.error?.code ?? "insert succeeded");

    // A can rename (and the trigger moves updated_at), then delete.
    await new Promise((r) => setTimeout(r, 1100));
    const renamed = await asA.from(TABLE).update({ name: "Renamed" }).eq("id", pathId).select("updated_at").single();
    check(
      !!renamed.data && Date.parse(renamed.data.updated_at) > Date.parse(inserted.data!.updated_at),
      "A can rename their path, and updated_at moves",
    );
    const removed = await asA.from(TABLE).delete().eq("id", pathId).select("id");
    check(removed.data?.length === 1, "A can delete their path");
  } finally {
    for (const person of people) {
      if (!person.id) continue;
      const { error } = await admin.auth.admin.deleteUser(person.id);
      console.log(error ? `Could NOT delete ${person.email}: ${error.message}` : `Deleted throwaway user ${person.email}`);
    }
    const ids = people.map((p) => p.id).filter(Boolean);
    if (ids.length > 0) {
      const leftovers = await admin.from(TABLE).select("id").in("user_id", ids);
      const users = await Promise.all(ids.map((id) => admin.auth.admin.getUserById(id)));
      check(
        leftovers.data?.length === 0 && users.every((u) => !u.data.user),
        "Cleanup: both users and their paths are gone",
        `${leftovers.data?.length} rows left`,
      );
    }
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
