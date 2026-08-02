"use client";

import { useActionState, useState } from "react";
import { Spinner } from "@/components/spinner";
import { updatePasswordAfterReset, type UpdatePasswordState } from "./actions";

const initialState: UpdatePasswordState = { error: null };

export function UpdatePasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAfterReset, initialState);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  return (
    <div className="w-full max-w-[380px]">
      <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">Set a new password</h1>
      <p className="mb-7 text-[13px] text-text-dim">Choose a new password for your account.</p>

      <form action={formAction} className="flex flex-col gap-3">
        <input
          type="password"
          name="newPassword"
          required
          minLength={8}
          placeholder="New password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="rounded-xl border border-white/10 bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths"
        />
        <input
          type="password"
          name="confirmPassword"
          required
          minLength={8}
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={`rounded-xl border bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths ${
            mismatch ? "border-danger" : "border-white/10"
          }`}
        />
        {mismatch && <p className="text-[12.5px] text-danger">Passwords don&apos;t match.</p>}
        {state.error && (
          <p className="text-[13px] text-danger" role="alert">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending || mismatch}
          className="mt-1 rounded-xl bg-maths py-[14px] text-center text-[15px] font-bold text-[#241000] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? (
            <span className="inline-flex items-center justify-center gap-2">
              <Spinner size={16} />
              Saving…
            </span>
          ) : (
            "Update password"
          )}
        </button>
      </form>
    </div>
  );
}
