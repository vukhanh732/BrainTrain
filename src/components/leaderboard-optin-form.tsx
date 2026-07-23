import { optInToLeaderboard } from "@/lib/profile-actions";

export function LeaderboardOptInForm({ username }: { username: string }) {
  return (
    <form action={optInToLeaderboard} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-text-dim">
        Show up on the leaderboard as <span className="font-bold text-text">{username}</span>?
      </p>
      <button
        type="submit"
        className="rounded-xl bg-maths px-4.5 py-2.5 text-sm font-bold text-[#241000] transition-transform hover:-translate-y-0.5 active:scale-95"
      >
        Join leaderboard
      </button>
    </form>
  );
}
