"use client";

import { useActionState } from "react";
import { Spinner } from "@/components/spinner";
import { setUsername, type SetUsernameState } from "@/lib/profile-actions";

const initialState: SetUsernameState = { error: null };

export function UsernameForm() {
  const [state, formAction, pending] = useActionState(setUsername, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input
        name="username"
        placeholder="Pick a username"
        required
        minLength={3}
        maxLength={20}
        pattern="[a-zA-Z0-9_]+"
        autoFocus
        className="rounded-xl border border-white/10 bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths"
      />
      <p className="text-[12px] text-text-faint">
        3-20 characters: letters, numbers, and underscores only. This is what other players see
        on the leaderboard.
      </p>

      {state.error && (
        <p className="text-[13px] text-danger" role="alert">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-1 rounded-xl bg-maths py-[14px] text-center text-[15px] font-bold text-[#241000] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60"
      >
        {pending ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Spinner size={16} />
            Saving…
          </span>
        ) : (
          "Continue"
        )}
      </button>
    </form>
  );
}
