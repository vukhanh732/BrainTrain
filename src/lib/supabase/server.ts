import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Server-side Supabase client for use in Server Components, Server Actions, and Route Handlers.
 * Cookie writes silently no-op when called from a Server Component render (Next.js only allows
 * writing cookies from Server Actions/Route Handlers) — the proxy's session refresh covers that case.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component — session refresh in proxy.ts handles this instead.
          }
        },
      },
    }
  );
}

/**
 * Admin client using the service role key — bypasses Row Level Security.
 * Server-only: never import this from client components. Used for webhook handlers, scheduled
 * functions, and cross-user operations (leaderboard aggregation, daily quest selection).
 */
export function createAdminClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {},
      },
    }
  );
}
