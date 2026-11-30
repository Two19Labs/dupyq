"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Divider, Field, GoogleButton, Message, friendlyError } from "@/components/auth/shared";
import { VerifyEmailStep } from "@/components/auth/VerifyEmailStep";

export function SignupForm({ next }: { next: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"details" | "code">("details");
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg({ kind: "error", text: "Use at least 8 characters for your password." }); return; }
    setBusy(true);
    setMsg(null);
    const { data, error } = await createClient().auth.signUp({
      email, password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); return; }
    // Supabase returns a user with no identities when the email is already registered.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setMsg({ kind: "error", text: "An account with this email already exists. Log in instead." });
      return;
    }
    setStep("code");
  }

  if (step === "code") return <VerifyEmailStep email={email} next={next} onBack={() => setStep("details")} />;

  return (
    <div className="space-y-4">
      <GoogleButton next={next} />
      <Divider />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password (8+ characters)" name="password" type="password" autoComplete="new-password" minLength={8}
          value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Message msg={msg} />
        <button disabled={busy} className="btn-blue w-full">{busy ? "Sending code…" : "Create account"}</button>
        <p className="text-xs text-ink-soft">We&apos;ll email you a 6-digit code to verify it&apos;s you.</p>
      </form>
      <p className="text-center text-sm text-ink-soft">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-blue hover:underline">Log in</Link>
      </p>
    </div>
  );
}
