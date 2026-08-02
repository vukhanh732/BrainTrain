"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Spinner } from "@/components/spinner";
import {
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  type AuthActionState,
} from "./actions";

const initialState: AuthActionState = { error: null };

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const isLogin = mode === "login";
  const [state, formAction, pending] = useActionState(
    isLogin ? signInWithPassword : signUpWithPassword,
    initialState
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const confirmMismatch = !isLogin && confirmPassword.length > 0 && password !== confirmPassword;

  if (!isLogin && state.success) {
    return (
      <div className="w-full max-w-[380px] text-center">
        <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">Check your email</h1>
        <p className="text-[13px] text-text-dim">{state.success}</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[380px]">
      <div className="mb-8 flex rounded-[14px] bg-surface p-1">
        <Link
          href="/signup"
          className={`flex-1 rounded-[10px] py-[9px] text-center text-[13px] font-bold transition-colors ${
            !isLogin ? "bg-text text-bg" : "text-text-dim"
          }`}
        >
          Sign up
        </Link>
        <Link
          href="/login"
          className={`flex-1 rounded-[10px] py-[9px] text-center text-[13px] font-bold transition-colors ${
            isLogin ? "bg-text text-bg" : "text-text-dim"
          }`}
        >
          Log in
        </Link>
      </div>

      <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">
        {isLogin ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mb-7 text-[13px] text-text-dim">
        {isLogin ? "Log in to keep your streak alive." : "Free forever. No credit card needed."}
      </p>

      <form action={signInWithGoogle.bind(null, next)}>
        <button
          type="submit"
          className="mb-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/40 bg-surface-raised px-4 py-[11px] text-sm font-semibold text-text transition-colors hover:border-white/70"
        >
          <span className="h-[18px] w-[18px] rounded-full bg-text" aria-hidden />
          Continue with Google
        </button>
      </form>

      <div className="mb-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[11px] text-text-faint">OR</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <input
          type="email"
          name="email"
          required
          placeholder="Email address"
          className="rounded-xl border border-white/10 bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths"
        />
        <input
          type="password"
          name="password"
          required
          minLength={8}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-xl border border-white/10 bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths"
        />

        {isLogin ? (
          <div className="mb-1 text-right">
            <Link href="/reset-password" className="text-[12.5px] font-semibold text-maths">
              Forgot password?
            </Link>
          </div>
        ) : (
          <>
            <input
              type="password"
              name="confirmPassword"
              required
              minLength={8}
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`rounded-xl border bg-surface px-4 py-[13px] text-sm text-text outline-none focus:border-maths ${
                confirmMismatch ? "border-danger" : "border-white/10"
              }`}
            />
            {confirmMismatch ? (
              <p className="text-[12.5px] text-danger">Passwords don&apos;t match.</p>
            ) : (
              <div className="h-1" />
            )}
          </>
        )}

        {state.error && (
          <p className="text-[13px] text-danger" role="alert">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || confirmMismatch}
          className="mb-1 rounded-xl bg-maths py-[14px] text-center text-[15px] font-bold text-[#241000] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? (
            <span className="inline-flex items-center justify-center gap-2">
              <Spinner size={16} />
              Please wait…
            </span>
          ) : isLogin ? (
            "Log in"
          ) : (
            "Create account"
          )}
        </button>
      </form>

      <p className="text-center text-[12.5px] text-text-faint">
        {isLogin
          ? "Don't have an account? "
          : "By signing up you agree to our Terms & Privacy Policy."}
        {isLogin && (
          <Link href="/signup" className="font-semibold text-maths">
            Sign up
          </Link>
        )}
      </p>
    </div>
  );
}
