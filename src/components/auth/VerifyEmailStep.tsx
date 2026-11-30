"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CodeField, Message, friendlyError } from "./shared";

/** Step 2 of sign-up (or login with an unverified email): enter the emailed code. */
export function VerifyEmailStep({ email, next, onBack }: { email: string; next: string; onBack: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>({
    kind: "info", text: `We sent a 6-digit code to ${email}. It expires in 30 minutes.`,
  });

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const sb = createClient();
    let { error } = await sb.auth.verifyOtp({ email, token: code, type: "email" });
    if (error) ({ error } = await sb.auth.verifyOtp({ email, token: code, type: "signup" }));
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); setBusy(false); return; }
    router.push(next);
    router.refresh();
  }

  async function resend() {
    setMsg(null);
    const { error } = await createClient().auth.resend({
      type: "signup", email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setMsg(error ? { kind: "error", text: friendlyError(error.message) } : { kind: "info", text: `New code sent to ${email}.` });
  }

  return (
    <form onSubmit={verify} className="space-y-4">
      <Message msg={msg} />
      <CodeField value={code} onChange={setCode} />
      <button disabled={busy || code.length < 6} className="btn-blue w-full">{busy ? "Checking…" : "Verify and continue"}</button>
      <div className="flex justify-between text-xs">
        <button type="button" onClick={onBack} className="text-ink-soft hover:text-ink">← Use a different email</button>
        <button type="button" onClick={resend} className="font-semibold text-blue hover:underline">Resend code</button>
      </div>
      <p className="text-xs text-ink-soft">You can also click the link in that email instead of typing the code.</p>
    </form>
  );
}
