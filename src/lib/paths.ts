/**
 * Saved paths (PLAN Build 6b): a named snapshot of the job + place, program
 * and study choices, stored in Supabase's `saved_paths` table
 * (supabase/migrations/20261007_saved_paths.sql).
 *
 * The browser talks to the table directly with the publishable key and the
 * user's session. Row level security limits every query to the user's own
 * rows, so nothing here filters by user for safety's sake; `user_id` is sent
 * on insert only because the policy checks it.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isProgram,
  isSelection,
  isStudy,
  type Program,
  type Selection,
  type Study,
} from "./selection";

const TABLE = "saved_paths";
export const MAX_NAME_LENGTH = 120;

/** What a saved path holds, in the table's `selection` column. */
export interface PathChoices {
  version: 1;
  selection: Selection;
  program: Program | null;
  study: Study | null;
}

export interface SavedPath {
  id: string;
  name: string;
  choices: PathChoices;
  createdAt: string;
  updatedAt: string;
}

/** The choices a stored row holds, or null when it doesn't fit this version. */
export function parseChoices(value: unknown): PathChoices | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || !isSelection(v.selection)) return null;
  if (v.program !== null && !isProgram(v.program)) return null;
  if (v.study !== null && !isStudy(v.study)) return null;
  return v as unknown as PathChoices;
}

/** "Registered nurse in Dallas–Fort Worth–Arlington, TX — MSN, UT Arlington". */
export function defaultPathName(choices: PathChoices): string {
  const { selection, program } = choices;
  const place = selection.metroName ?? selection.stateName;
  const base = `${selection.title} in ${place}`;
  const name = program?.name.trim() ? `${base} — ${program.name.trim()}` : base;
  return name.length > MAX_NAME_LENGTH
    ? `${name.slice(0, MAX_NAME_LENGTH - 1)}…`
    : name;
}

interface Row {
  id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
}

/** Turns a Supabase error into a sentence a user can act on. */
function failure(action: string, error: { message: string; code?: string }): Error {
  // PGRST205: the table isn't there (the migration hasn't been run).
  if (error.code === "PGRST205") {
    return new Error(`Saved paths aren’t set up on this site yet, so we couldn’t ${action}.`);
  }
  return new Error(`We couldn’t ${action}: ${error.message}`);
}

/** The signed-in user's paths, most recently changed first. */
export async function listPaths(supabase: SupabaseClient): Promise<SavedPath[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id,name,selection,created_at,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw failure("load your saved paths", error);

  const paths: SavedPath[] = [];
  for (const row of (data ?? []) as Row[]) {
    const choices = parseChoices(row.selection);
    // A row this version can't read is skipped rather than shown broken.
    if (choices === null) continue;
    paths.push({
      id: row.id,
      name: row.name,
      choices,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
  return paths;
}

export async function savePath(
  supabase: SupabaseClient,
  userId: string,
  name: string,
  choices: PathChoices,
): Promise<void> {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("Give the path a name.");
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new Error(`Keep the name under ${MAX_NAME_LENGTH} characters.`);
  }
  const { error } = await supabase
    .from(TABLE)
    .insert({ user_id: userId, name: trimmed, selection: choices });
  if (error) throw failure("save this path", error);
}

export async function deletePath(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw failure("delete that path", error);
}
