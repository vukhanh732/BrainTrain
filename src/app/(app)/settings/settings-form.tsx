"use client";

import { useActionState, useState } from "react";
import { Spinner } from "@/components/spinner";
import { updatePassword, type UpdatePasswordState } from "./actions";

const initialState: UpdatePasswordState = { error: null };

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(updatePassword, initialState);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const mismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  return (
    <form
      action={formAction}
      className="flex max-w-[380px] flex-col gap-3"
      onSubmit={() => {
        setNewPassword("");
        setConfirmPassword("");
      }}
    >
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
      {mismatch && (
        <p className="text-[12.5px] text-danger">Passwords don&apos;t match.</p>
      )}
      {state.error && (
        <p className="text-[13px] text-danger" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="text-[13px] text-memory" role="status">
          {state.success}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || mismatch}
        className="mt-1 rounded-xl bg-maths py-[13px] text-center text-[14px] font-bold text-[#241000] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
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
  );
}
