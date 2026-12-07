import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  defaultPathName,
  deletePath,
  listPaths,
  parseChoices,
  savePath,
  type PathChoices,
} from "./paths";

/** Build 6b: saved paths, with a fake Supabase table client. */

const CHOICES: PathChoices = {
  version: 1,
  selection: {
    soc: "291141",
    title: "Registered nurse",
    stateFips: "48",
    stateName: "Texas",
    stateMedian: 88000,
    year: 2025,
    metroCode: "0019100",
    metroName: "Dallas–Fort Worth–Arlington, TX",
    metroMedian: 91000,
  },
  program: { name: "MSN", tuition: 30000, years: 2 },
  study: {
    studyMode: "part",
    partTimeLength: null,
    payWhileStudying: null,
    reimbursementPerYear: 5250,
    scenario: "base",
  },
};

type Result = { data?: unknown; error: null | { message: string; code?: string } };

/** Records the calls the paths module makes, and answers with `result`. */
function fakeClient(result: Result) {
  const calls: { op: string; args: unknown[] }[] = [];
  const done = Promise.resolve(result);
  const builder = {
    select: (...args: unknown[]) => (calls.push({ op: "select", args }), builder),
    order: (...args: unknown[]) => (calls.push({ op: "order", args }), done),
    insert: (...args: unknown[]) => (calls.push({ op: "insert", args }), done),
    delete: () => (calls.push({ op: "delete", args: [] }), builder),
    eq: (...args: unknown[]) => (calls.push({ op: "eq", args }), done),
  };
  const from = vi.fn(() => builder);
  return { client: { from } as unknown as SupabaseClient, calls, from };
}

describe("parseChoices", () => {
  it("accepts what currentChoices produces", () => {
    expect(parseChoices(JSON.parse(JSON.stringify(CHOICES)))).toEqual(CHOICES);
    expect(parseChoices({ ...CHOICES, program: null, study: null })).not.toBeNull();
  });

  it("rejects other versions and broken rows", () => {
    expect(parseChoices({ ...CHOICES, version: 2 })).toBeNull();
    expect(parseChoices({ ...CHOICES, selection: { soc: "291141" } })).toBeNull();
    expect(parseChoices(null)).toBeNull();
  });
});

describe("defaultPathName", () => {
  it("names the job, the most local place and the program", () => {
    expect(defaultPathName(CHOICES)).toBe(
      "Registered nurse in Dallas–Fort Worth–Arlington, TX — MSN",
    );
    const statewide = { ...CHOICES, program: null, selection: { ...CHOICES.selection, metroName: undefined } };
    expect(defaultPathName(statewide)).toBe("Registered nurse in Texas");
  });

  it("stays within the 120-character limit", () => {
    const long = { ...CHOICES, program: { ...CHOICES.program!, name: "x".repeat(200) } };
    expect(defaultPathName(long).length).toBe(120);
  });
});

describe("listPaths", () => {
  it("returns readable rows newest first and skips ones it can't read", async () => {
    const { client, calls, from } = fakeClient({
      data: [
        { id: "a", name: "Nursing", selection: CHOICES, created_at: "2026-10-07T00:00:00Z", updated_at: "2026-10-07T00:00:00Z" },
        { id: "b", name: "Old format", selection: { version: 0 }, created_at: "x", updated_at: "x" },
      ],
      error: null,
    });
    const paths = await listPaths(client);
    expect(from).toHaveBeenCalledWith("saved_paths");
    expect(calls.find((c) => c.op === "order")?.args).toEqual(["updated_at", { ascending: false }]);
    expect(paths.map((p) => p.id)).toEqual(["a"]);
    expect(paths[0].choices).toEqual(CHOICES);
  });

  it("says plainly when the table hasn't been set up", async () => {
    const { client } = fakeClient({ error: { code: "PGRST205", message: "no table" } });
    await expect(listPaths(client)).rejects.toThrow("Saved paths aren’t set up on this site yet");
  });
});

describe("savePath and deletePath", () => {
  it("saves the trimmed name, the user id the policy checks, and the choices", async () => {
    const { client, calls } = fakeClient({ error: null });
    await savePath(client, "user-1", "  Nursing  ", CHOICES);
    expect(calls).toEqual([
      { op: "insert", args: [{ user_id: "user-1", name: "Nursing", selection: CHOICES }] },
    ]);
  });

  it("refuses an empty name before calling Supabase", async () => {
    const { client, from } = fakeClient({ error: null });
    await expect(savePath(client, "user-1", "   ", CHOICES)).rejects.toThrow("Give the path a name.");
    expect(from).not.toHaveBeenCalled();
  });

  it("deletes by id", async () => {
    const { client, calls } = fakeClient({ error: null });
    await deletePath(client, "a");
    expect(calls).toEqual([
      { op: "delete", args: [] },
      { op: "eq", args: ["id", "a"] },
    ]);
  });
});
