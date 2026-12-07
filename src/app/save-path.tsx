"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  MAX_NAME_LENGTH,
  defaultPathName,
  savePath,
  type PathChoices,
} from "@/lib/paths";
import { currentChoices, useSelection } from "@/lib/selection";
import { useSignedInUser } from "@/lib/supabase/use-user";

type Status =
  | { state: "idle" }
  | { state: "naming"; name: string }
  | { state: "saving"; name: string }
  | { state: "saved"; name: string }
  | { state: "error"; name: string; message: string };

/**
 * "Save this path" on the Start screen (PLAN Build 6b). Signed out, it offers
 * sign-in instead; signed in, it saves the current job, program and study
 * choices under a name the user can change.
 */
export default function SavePath() {
  const auth = useSignedInUser();
  // Re-render when the job choice changes, so the button knows if there is
  // anything to save.
  const selection = useSelection();
  const [status, setStatus] = useState<Status>({ state: "idle" });

  if (auth.state === "unavailable" || auth.state === "checking") return null;

  if (auth.state === "signed-out") {
    return (
      <Link href="/sign-in?next=/" className={secondaryButton}>
        Sign in to save this path
      </Link>
    );
  }

  if (selection === null) {
    return (
      <span className="text-xs text-muted">
        Pick a job with BLS pay data to save this path.
      </span>
    );
  }

  if (status.state === "saved") {
    return (
      <span role="status" className="text-sm text-ink-secondary">
        Saved as “{status.name}”.{" "}
        <Link href="/paths" className="text-accent hover:underline">
          See your paths
        </Link>
      </span>
    );
  }

  if (status.state === "idle") {
    return (
      <button
        type="button"
        className={secondaryButton}
        onClick={() => {
          const choices = currentChoices();
          if (choices) setStatus({ state: "naming", name: defaultPathName(choices) });
        }}
      >
        Save this path
      </button>
    );
  }

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const choices: PathChoices | null = currentChoices();
    if (choices === null) return;
    setStatus({ state: "saving", name: status.name });
    try {
      await savePath(auth.supabase, auth.user.id, status.name, choices);
      setStatus({ state: "saved", name: status.name.trim() });
    } catch (cause) {
      setStatus({
        state: "error",
        name: status.name,
        message: cause instanceof Error ? cause.message : String(cause),
      });
    }
  };

  return (
    <form onSubmit={save} className="flex w-full flex-wrap items-center gap-2">
      <label className="min-w-0 flex-1">
        <span className="sr-only">Name for this path</span>
        <span className="flex items-center rounded-md border border-hairline bg-plane focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
          <input
            className="w-full bg-transparent px-2.5 py-1.5 text-sm text-ink outline-none"
            type="text"
            maxLength={MAX_NAME_LENGTH}
            value={status.name}
            onChange={(e) =>
              setStatus({ state: "naming", name: e.target.value })
            }
            autoFocus
          />
        </span>
      </label>
      <button
        type="submit"
        disabled={status.state === "saving"}
        className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {status.state === "saving" ? "Saving…" : "Save"}
      </button>
      <button
        type="button"
        className="text-sm text-muted hover:text-ink"
        onClick={() => setStatus({ state: "idle" })}
      >
        Cancel
      </button>
      {status.state === "error" && (
        <p role="alert" className="w-full text-xs text-ink-secondary">
          {status.message}
        </p>
      )}
    </form>
  );
}

/** Sits beside the accent "See if it pays off" button as its quieter partner. */
const secondaryButton =
  "inline-flex items-center rounded-md border border-hairline bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-accent";
