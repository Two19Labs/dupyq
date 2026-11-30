"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CodeField, Field, Message, friendlyError } from "@/components/auth/shared";

/** Change password: email a reauthentication code, then set the new password with it. */
export function ChangePasswordForm({ email }: { email: string }) {
  const [step, setStep] = useState<"start" | "code">("start");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function sendCode() {
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.reauthenticate();
    setBusy(false);
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); return; }
    setStep("code");
    setMsg({ kind: "info", text: `We sent a 6-digit code to ${email}.` });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg({ kind: "error", text: "Use at least 8 characters." }); return; }
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password, nonce: code });
    setBusy(false);
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); return; }
    setStep("start"); setCode(""); setPassword("");
    setMsg({ kind: "info", text: "Password changed." });
  }

  if (step === "start") {
    return (
      <div className="space-y-3">
        <Message msg={msg} />
        <button type="button" onClick={sendCode} disabled={busy} className="btn-primary btn-sm">{busy ? "Sending…" : "Email me a code to change password"}</button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="max-w-sm space-y-4">
      <Message msg={msg} />
      <CodeField value={code} onChange={setCode} />
      <Field label="New password (8+ characters)" name="new-password" type="password" autoComplete="new-password" minLength={8} required
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <div className="flex items-center gap-3">
        <button disabled={busy || code.length < 6} className="btn-blue btn-sm">{busy ? "Saving…" : "Change password"}</button>
        <button type="button" onClick={sendCode} className="text-xs font-semibold text-blue hover:underline">Resend code</button>
        <button type="button" onClick={() => { setStep("start"); setMsg(null); }} className="text-xs text-ink-soft hover:text-ink">Cancel</button>
      </div>
    </form>
  );
}
