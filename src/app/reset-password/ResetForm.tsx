"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Field, Message, friendlyError } from "@/components/auth/shared";

/** Used after clicking a password-reset link: the recovery session already exists. */
export function ResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg({ kind: "error", text: "Use at least 8 characters." }); return; }
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) { setMsg({ kind: "error", text: friendlyError(error.message) }); setBusy(false); return; }
    router.push("/dashboard?reset=1");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="New password (8+ characters)" name="password" type="password" autoComplete="new-password" minLength={8} required
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <Message msg={msg} />
      <button disabled={busy} className="btn-blue w-full">{busy ? "Saving…" : "Set new password"}</button>
    </form>
  );
}
