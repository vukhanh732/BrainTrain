import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { UpdatePasswordForm } from "../update-password-form";

export default async function UpdatePasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="w-full max-w-[380px] text-center">
        <h1 className="mb-1.5 font-display text-2xl font-semibold text-text">Link expired</h1>
        <p className="text-[13px] text-text-dim">
          This password reset link is invalid or has expired.
        </p>
        <Link href="/reset-password" className="mt-6 inline-block text-[12.5px] font-semibold text-maths">
          Request a new link
        </Link>
      </div>
    );
  }

  return <UpdatePasswordForm />;
}
