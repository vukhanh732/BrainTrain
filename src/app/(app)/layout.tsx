import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Defense in depth: proxy.ts already redirects unauthenticated requests away from this route
  // group, but proxy checks are optimistic-only and must never be the sole authorization gate.
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  const initials = (profile?.display_name ?? user.email ?? "?")
    .trim()
    .split(/\s+/)
    .map((part: string) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <div className="pointer-events-none absolute -right-20 -top-24 h-85 w-85 rounded-full bg-maths opacity-15 blur-3xl" />
      <div className="pointer-events-none absolute left-1/3 top-40 h-55 w-55 rounded-full bg-focus opacity-10 blur-3xl" />

      <div className="relative mx-auto flex max-w-[1180px] items-center justify-between px-8 py-5.5">
        <Link href="/" className="font-display text-xl font-bold text-text">
          Brain Trainer
        </Link>
        <div className="flex items-center gap-6.5">
          <Link href="/dashboard" className="text-[13.5px] font-bold text-text">
            Dashboard
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="text-[13.5px] font-semibold text-text-dim transition-colors hover:text-text"
            >
              Sign out
            </button>
          </form>
          <div className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-maths text-[13px] font-bold text-[#241000]">
            {initials}
          </div>
        </div>
      </div>
      <main className="relative mx-auto max-w-[1180px] px-8 pb-24 pt-3">{children}</main>
    </div>
  );
}
