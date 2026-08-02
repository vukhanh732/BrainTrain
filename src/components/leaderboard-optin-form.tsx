"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "@/components/spinner";
import { optInToLeaderboard } from "@/lib/profile-actions";

function JoinButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-maths px-4.5 py-2.5 text-sm font-bold text-[#241000] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60"
    >
      {pending ? (
        <span className="inline-flex items-center justify-center gap-2">
          <Spinner size={16} />
          Joining…
        </span>
      ) : (
        "Join leaderboard"
      )}
    </button>
  );
}

export function LeaderboardOptInForm({ username }: { username: string }) {
  return (
    <form action={optInToLeaderboard} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-text-dim">
        Show up on the leaderboard as <span className="font-bold text-text">{username}</span>?
      </p>
      <JoinButton />
    </form>
  );
}
