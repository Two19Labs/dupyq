"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CodeField, Field, Message, friendlyError } from "@/components/auth/shared";

export function ForgotForm({ initialEmail }: { initialEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); return; }
    setStep("code");
    setMsg({ kind: "info", text: `If ${email} has an account, a 6-digit code is on its way. It expires in 30 minutes.` });
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg({ kind: "error", text: "Use at least 8 characters for your new password." }); return; }
    setBusy(true);
    setMsg(null);
    const sb = createClient();
    const { error } = await sb.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); setBusy(false); return; }
    const { error: upd } = await sb.auth.updateUser({ password });
    if (upd) { setMsg({ kind: "error", text: friendlyError(upd.message) }); setBusy(false); return; }
    router.push("/dashboard?reset=1");
    router.refresh();
  }

  if (step === "email") {
    return (
      <form onSubmit={sendCode} className="space-y-4">
        <Field label="Email" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Message msg={msg} />
        <button disabled={busy} className="btn-blue w-full">{busy ? "Sending…" : "Email me a code"}</button>
        <p className="text-center text-sm text-ink-soft"><Link href="/login" className="text-blue hover:underline">← Back to log in</Link></p>
      </form>
    );
  }

  return (
    <form onSubmit={reset} className="space-y-4">
      <Message msg={msg} />
      <CodeField value={code} onChange={setCode} />
      <Field label="New password (8+ characters)" name="password" type="password" autoComplete="new-password" minLength={8} required
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <button disabled={busy || code.length < 6} className="btn-blue w-full">{busy ? "Saving…" : "Set new password"}</button>
      <div className="flex justify-between text-xs">
        <button type="button" onClick={() => setStep("email")} className="text-ink-soft hover:text-ink">← Different email</button>
        <button type="button" onClick={() => sendCode()} className="font-semibold text-blue hover:underline">Resend code</button>
      </div>
    </form>
  );
}
