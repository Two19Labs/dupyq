"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Divider, Field, GoogleButton, Message, friendlyError } from "@/components/auth/shared";
import { VerifyEmailStep } from "@/components/auth/VerifyEmailStep";

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [verify, setVerify] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(
    initialError ? { kind: "error", text: initialError } : null,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = createClient();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.toLowerCase().includes("email not confirmed")) {
        await sb.auth.resend({ type: "signup", email });
        setVerify(true);
      } else setMsg({ kind: "error", text: friendlyError(error.message) });
      setBusy(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  if (verify) return <VerifyEmailStep email={email} next={next} onBack={() => setVerify(false)} />;

  return (
    <div className="space-y-4">
      <GoogleButton next={next} />
      <Divider />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div>
          <Field label="Password" name="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Link href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ""}`} className="mt-1.5 inline-block text-xs text-blue hover:underline">Forgot password?</Link>
        </div>
        <Message msg={msg} />
        <button disabled={busy} className="btn-blue w-full">{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="text-center text-sm text-ink-soft">
        New here? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-blue hover:underline">Create an account</Link>
      </p>
    </div>
  );
}
