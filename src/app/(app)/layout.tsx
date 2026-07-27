import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { AmbientBackground } from "@/components/ambient-background";
import { Logo } from "@/components/logo-mark";
import { CoffeeLink } from "@/components/coffee-link";

const APP_BLOBS = [
  { colorVar: "var(--color-maths)", sizeClass: "h-85 w-85", positionClass: "-right-20 -top-24", opacityClass: "opacity-15", durationS: 16 },
  { colorVar: "var(--color-focus)", sizeClass: "h-55 w-55", positionClass: "left-1/3 top-40", opacityClass: "opacity-10", durationS: 21, delayS: 3 },
  { colorVar: "var(--color-pattern)", sizeClass: "h-45 w-45", positionClass: "-bottom-10 right-1/4", opacityClass: "opacity-10", durationS: 19, delayS: 6 },
];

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

  // Every account must pick a username before using the app — it's what shows up on the
  // leaderboard, so it can't be left unset the way an optional display name could be.
  if (!profile?.display_name) {
    redirect("/username");
  }

  const initials = (profile?.display_name ?? user.email ?? "?")
    .trim()
    .split(/\s+/)
    .map((part: string) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg">
      <AmbientBackground blobs={APP_BLOBS} />

      <div className="relative mx-auto flex max-w-[1180px] items-center justify-between px-8 py-5.5">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-6.5">
          <Link href="/dashboard" className="text-[13.5px] font-bold text-text">
            Dashboard
          </Link>
          <Link href="/insights" className="text-[13.5px] font-semibold text-text-dim transition-colors hover:text-text">
            Insights
          </Link>
          <Link href="/settings" className="text-[13.5px] font-semibold text-text-dim transition-colors hover:text-text">
            Settings
          </Link>
          <CoffeeLink />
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
