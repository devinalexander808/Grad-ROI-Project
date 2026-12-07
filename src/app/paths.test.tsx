// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Selection } from "@/lib/selection";

/**
 * Build 6b: the Save this path control and the Your paths page, with the
 * Supabase browser client faked by an in-memory table. Row level security is
 * tested for real against Supabase in scripts/verify-path-isolation.ts.
 */

const NURSE: Selection = {
  soc: "291141",
  title: "Registered nurse",
  stateFips: "48",
  stateName: "Texas",
  stateMedian: 88000,
  year: 2025,
};

interface Row {
  id: string;
  user_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
}

let user: { id: string; email: string } | null;
let rows: Row[];

const auth = {
  getUser: vi.fn(async () => ({ data: { user } })),
  onAuthStateChange: vi.fn(() => ({
    data: { subscription: { unsubscribe: vi.fn() } },
  })),
  signOut: vi.fn(),
};

function from() {
  return {
    select: () => ({
      order: async () => ({ data: [...rows], error: null }),
    }),
    insert: async (row: Omit<Row, "id" | "created_at" | "updated_at">) => {
      rows.push({
        ...row,
        id: `path-${rows.length + 1}`,
        created_at: "2026-10-07T12:00:00Z",
        updated_at: "2026-10-07T12:00:00Z",
      });
      return { error: null };
    },
    delete: () => ({
      eq: async (_column: "id", id: string) => {
        rows = rows.filter((r) => r.id !== id);
        return { error: null };
      },
    }),
  };
}

vi.mock("@/lib/supabase/browser", () => ({
  browserSupabase: () => ({ auth, from }),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const { default: SavePath } = await import("./save-path");
const { default: PathsPage } = await import("./paths/page");

beforeEach(() => {
  user = { id: "user-1", email: "pat@example.com" };
  rows = [];
  push.mockClear();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("Save this path", () => {
  it("asks a signed-out user to sign in instead", async () => {
    user = null;
    render(<SavePath />);
    const link = await screen.findByRole("link", { name: "Sign in to save this path" });
    expect(link.getAttribute("href")).toBe("/sign-in?next=/");
  });

  it("saves the current choices under a name the user can change", async () => {
    window.localStorage.setItem("pathfinder.selection", JSON.stringify(NURSE));
    render(<SavePath />);

    fireEvent.click(await screen.findByRole("button", { name: "Save this path" }));
    const name = screen.getByLabelText("Name for this path") as HTMLInputElement;
    expect(name.value).toBe("Registered nurse in Texas");
    fireEvent.change(name, { target: { value: "Nursing in Texas" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/Saved as “Nursing in Texas”/)).toBeTruthy();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      user_id: "user-1",
      name: "Nursing in Texas",
      selection: { version: 1, selection: NURSE, program: null, study: null },
    });
  });

  it("waits for a job before offering to save", async () => {
    render(<SavePath />);
    expect(await screen.findByText(/Pick a job with BLS pay data/)).toBeTruthy();
  });
});

describe("Your paths", () => {
  beforeEach(() => {
    rows = [
      {
        id: "path-1",
        user_id: "user-1",
        name: "Nursing in Texas",
        selection: { version: 1, selection: NURSE, program: { name: "MSN", tuition: 30000, years: 2 }, study: null },
        created_at: "2026-10-07T12:00:00Z",
        updated_at: "2026-10-07T12:00:00Z",
      },
    ];
  });

  it("lists saved paths with the pay figure's source and year", async () => {
    render(<PathsPage />);
    expect(await screen.findByRole("heading", { name: "Nursing in Texas" })).toBeTruthy();
    expect(screen.getByText("Registered nurse in Texas · MSN")).toBeTruthy();
    expect(screen.getByText(/\$88,000 \(BLS OEWS, latest available, 2025\)/)).toBeTruthy();
  });

  it("reopens a path on the Start screen", async () => {
    render(<PathsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Open" }));

    expect(JSON.parse(window.localStorage.getItem("pathfinder.selection")!)).toEqual(NURSE);
    expect(JSON.parse(window.localStorage.getItem("pathfinder.program")!)).toMatchObject({ name: "MSN" });
    expect(window.localStorage.getItem("pathfinder.study")).toBeNull();
    expect(push).toHaveBeenCalledWith("/");
  });

  it("deletes only after a second, explicit click", async () => {
    render(<PathsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(rows).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
    expect(await screen.findByText(/No saved paths yet/)).toBeTruthy();
    expect(rows).toHaveLength(0);
  });

  it("asks a signed-out user to sign in", async () => {
    user = null;
    render(<PathsPage />);
    const link = await screen.findByRole("link", { name: "Sign in" });
    expect(link.getAttribute("href")).toBe("/sign-in?next=/paths");
  });
});
