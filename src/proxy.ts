import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/lib/supabase/config";

/**
 * Keeps the Supabase sign-in session fresh on the server (PLAN Build 6b).
 * Next 16 calls middleware "proxy" (node_modules/next/dist/docs/01-app/
 * 01-getting-started/16-proxy.md); it runs on Node by default.
 *
 * Access tokens expire after an hour. Checking the session here lets Supabase
 * swap in a refreshed one, and the new cookies are written onto both the
 * request (so server code later in this request sees the fresh session) and
 * the response (so the browser keeps it). Requests without a Supabase cookie
 * have nothing to refresh and skip the auth call entirely.
 */
export async function proxy(request: NextRequest) {
  const auth = authConfig();
  const hasSession = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));
  if (auth === null || !hasSession) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(auth.url, auth.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) {
          response.cookies.set(name, value, options);
        }
        // Responses that set auth cookies must never be cached and shared.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Verifies the session and refreshes it if it has expired. A failure here
  // (Supabase down) must not take the page down with it.
  try {
    await supabase.auth.getClaims();
  } catch (cause) {
    console.warn(
      "[proxy] session check failed:",
      cause instanceof Error ? cause.message : String(cause),
    );
  }
  return response;
}

export const config = {
  // Everything but static files and the data APIs, which never read the user.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/occupation|api/occupations|api/schools).*)",
  ],
};
