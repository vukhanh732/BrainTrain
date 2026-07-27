import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "./settings-form";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const hasPasswordIdentity = (user.identities ?? []).some(
    (identity) => identity.provider === "email"
  );

  return (
    <div className="mx-auto max-w-[560px] pt-6">
      <h1 className="mb-1 font-display text-2xl font-bold text-text">Settings</h1>
      <p className="mb-8 text-[13.5px] text-text-dim">{user.email}</p>

      <div className="rounded-[18px] bg-surface p-6">
        <h2 className="mb-4 text-base font-bold text-text">Change password</h2>
        {hasPasswordIdentity ? (
          <ChangePasswordForm />
        ) : (
          <p className="text-[13px] text-text-dim">
            Your account signs in with Google, so there&apos;s no password to change here.
          </p>
        )}
      </div>
    </div>
  );
}
