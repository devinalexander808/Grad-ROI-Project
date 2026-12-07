import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** Build 6b: the proxy refreshes the Supabase session, and only when there is one. */

const getClaims = vi.fn(async () => ({ data: null, error: null }));
const createServerClient = vi.fn(
  (_url: string, _key: string, options: { cookies: { setAll: (toSet: { name: string; value: string; options: object }[], headers: Record<string, string>) => void } }) => {
    // Simulate Supabase refreshing an expired session.
    getClaims.mockImplementationOnce(async () => {
      options.cookies.setAll(
        [{ name: "sb-test-auth-token", value: "fresh", options: { path: "/" } }],
        { "Cache-Control": "private, no-store" },
      );
      return { data: null, error: null };
    });
    return { auth: { getClaims } };
  },
);

vi.mock("@supabase/ssr", () => ({ createServerClient }));

const { proxy } = await import("./proxy");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  createServerClient.mockClear();
  getClaims.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy", () => {
  it("does nothing for a visitor who isn't signed in", async () => {
    await proxy(new NextRequest("http://localhost:3000/"));
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("refreshes a signed-in session and keeps the response out of shared caches", async () => {
    const request = new NextRequest("http://localhost:3000/", {
      headers: { cookie: "sb-test-auth-token=stale" },
    });
    const response = await proxy(request);

    expect(getClaims).toHaveBeenCalledOnce();
    expect(response.cookies.get("sb-test-auth-token")?.value).toBe("fresh");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    // Server code later in the same request sees the fresh session too.
    expect(request.cookies.get("sb-test-auth-token")?.value).toBe("fresh");
  });

  it("uses the publishable key, never the secret one", async () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_should_not_be_used");
    await proxy(
      new NextRequest("http://localhost:3000/", {
        headers: { cookie: "sb-test-auth-token=stale" },
      }),
    );
    expect(createServerClient.mock.calls[0][1]).toBe("sb_publishable_test");
  });

  it("does nothing when sign-in isn't set up", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    await proxy(
      new NextRequest("http://localhost:3000/", {
        headers: { cookie: "sb-test-auth-token=stale" },
      }),
    );
    expect(createServerClient).not.toHaveBeenCalled();
  });
});
