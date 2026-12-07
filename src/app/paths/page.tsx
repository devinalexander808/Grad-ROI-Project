"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { formatDollars, latestAvailable } from "@/lib/format";
import { deletePath, listPaths, type SavedPath } from "@/lib/paths";
import { openChoices } from "@/lib/selection";
import { useSignedInUser } from "@/lib/supabase/use-user";

/**
 * "Your paths" (PLAN Build 6b): the signed-in user's saved paths, each one
 * reopenable on the Start screen or deletable. Row level security means this
 * list can only ever hold the user's own rows.
 */
export default function PathsPage() {
  const auth = useSignedInUser();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Your paths
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Jobs, places and programs you saved. Open one to pick up where you
          left off.
        </p>
      </header>

      {auth.state === "checking" && (
        <p className="text-sm text-ink-secondary">Loading…</p>
      )}
      {auth.state === "unavailable" && (
        <Card>
          <p className="text-sm text-ink-secondary">
            Sign-in isn’t set up on this site yet, so there are no saved paths.
          </p>
        </Card>
      )}
      {auth.state === "signed-out" && (
        <Card>
          <p className="text-sm text-ink-secondary">
            <Link href="/sign-in?next=/paths" className="text-accent hover:underline">
              Sign in
            </Link>{" "}
            to see your saved paths.
          </p>
        </Card>
      )}
      {auth.state === "signed-in" && (
        <PathList supabase={auth.supabase} userId={auth.user.id} />
      )}
    </div>
  );
}

type Load =
  | { state: "loading" }
  | { state: "ready"; paths: SavedPath[] }
  | { state: "error"; message: string };

function PathList({
  supabase,
  userId,
}: {
  supabase: SupabaseClient;
  userId: string;
}) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [confirming, setConfirming] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listPaths(supabase)
      .then((paths) => live && setLoad({ state: "ready", paths }))
      .catch(
        (cause: unknown) =>
          live &&
          setLoad({
            state: "error",
            message: cause instanceof Error ? cause.message : String(cause),
          }),
      );
    return () => {
      live = false;
    };
    // userId: a different user signing in reloads the list.
  }, [supabase, userId]);

  if (load.state === "loading") {
    return <p className="text-sm text-ink-secondary">Loading your paths…</p>;
  }
  if (load.state === "error") {
    return (
      <Card>
        <p role="alert" className="text-sm text-ink-secondary">
          {load.message}
        </p>
      </Card>
    );
  }
  if (load.paths.length === 0) {
    return (
      <Card>
        <p className="text-sm text-ink-secondary">
          No saved paths yet. Choose a job and program on the{" "}
          <Link href="/" className="text-accent hover:underline">
            Start screen
          </Link>
          , then press Save this path.
        </p>
      </Card>
    );
  }

  const remove = async (id: string) => {
    setProblem(null);
    try {
      await deletePath(supabase, id);
      setLoad({
        state: "ready",
        paths: load.paths.filter((p) => p.id !== id),
      });
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : String(cause));
    }
    setConfirming(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {problem && (
        <p role="alert" className="text-sm text-ink-secondary">
          {problem}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {load.paths.map((path) => {
          const { selection, program } = path.choices;
          const place = selection.metroName ?? selection.stateName;
          const median = selection.metroMedian ?? selection.stateMedian;
          return (
            <li key={path.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-ink">{path.name}</h2>
                    <p className="mt-1 text-sm text-ink-secondary">
                      {selection.title} in {place}
                      {program?.name ? ` · ${program.name}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Median pay when saved: {formatDollars(median)} (BLS OEWS,{" "}
                      {latestAvailable(selection.year)}). Saved{" "}
                      {new Date(path.createdAt).toLocaleDateString("en-US", {
                        dateStyle: "medium",
                      })}
                      .
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
                      onClick={() => {
                        openChoices(path.choices);
                        router.push("/");
                      }}
                    >
                      Open
                    </button>
                    {confirming === path.id ? (
                      <>
                        <button
                          type="button"
                          className="rounded-md border border-hairline px-3 py-1.5 text-sm text-ink hover:border-accent"
                          onClick={() => remove(path.id)}
                        >
                          Delete for good
                        </button>
                        <button
                          type="button"
                          className="text-sm text-muted hover:text-ink"
                          onClick={() => setConfirming(null)}
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="rounded-md px-3 py-1.5 text-sm text-ink-secondary hover:bg-plane hover:text-ink"
                        onClick={() => setConfirming(path.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-xl border border-hairline bg-surface p-5">
      {children}
    </section>
  );
}
