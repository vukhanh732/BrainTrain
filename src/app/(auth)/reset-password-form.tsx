"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Spinner } from "@/components/spinner";
import { requestPasswordReset, type AuthActionState } from "./actions";

const initialState: AuthActionState = { error: null };

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, initialState);
  const [email, setEmail] = useState("");

  if (state.success) {
    return (
      <div className="w-full max-w-[380px] text-center">
        <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">Check your email</h1>
        <p className="text-[13px] text-text-dim">{state.success}</p>
        <Link href="/login" className="mt-6 inline-block text-[12.5px] font-semibold text-maths">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[380px]">
      <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">Reset your password</h1>
      <p className="mb-7 text-[13px] text-text-dim">
        Enter the email on your account and we&apos;ll send you a link to set a new password.
      </p>

      <form action={formAction} className="flex flex-col gap-3">
        <input
          type="email"
          name="email"
          required
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-xl border border-white/10 bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths"
        />
        {state.error && (
          <p className="text-[13px] text-danger" role="alert">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-1 rounded-xl bg-maths py-[14px] text-center text-[15px] font-bold text-[#241000] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? (
            <span className="inline-flex items-center justify-center gap-2">
              <Spinner size={16} />
              Sending…
            </span>
          ) : (
            "Send reset link"
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-[12.5px] text-text-faint">
        <Link href="/login" className="font-semibold text-maths">
          Back to login
        </Link>
      </p>
    </div>
  );
}
