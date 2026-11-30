"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export const CODE_LENGTH = 6;

/** Turn Supabase auth errors into plain sentences. */
export function friendlyError(message: string | undefined) {
  const m = (message ?? "").toLowerCase();
  if (!m) return "Something went wrong. Try again.";
  if (m.includes("invalid login credentials")) return "Wrong email or password.";
  if (m.includes("email not confirmed")) return "Your email isn't verified yet. We've sent you a new code.";
  if (m.includes("token has expired") || m.includes("otp_expired") || m.includes("expired"))
    return "That code has expired. Send a new one.";
  if (m.includes("invalid") && (m.includes("token") || m.includes("otp"))) return "That code isn't right. Check the email and try again.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Log in instead.";
  if (m.includes("password should be") || m.includes("weak")) return "Use a stronger password: at least 8 characters.";
  if (m.includes("same password") || m.includes("should be different")) return "Pick a password different from your current one.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Too many attempts. Wait a minute and try again.";
  if (m.includes("provider is not enabled") || m.includes("unsupported provider")) return "Google sign-in isn't switched on yet.";
  if (m.includes("reauthentication") || m.includes("nonce")) return "That code isn't right or has expired. Send a new one.";
  return message!;
}

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={props.id ?? props.name}>{label}</label>
      <input id={props.id ?? props.name} className="input" {...props} />
    </div>
  );
}

/** Big 6-digit code box. */
export function CodeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor="code">6-digit code</label>
      <input
        id="code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required
        pattern={`[0-9]{${CODE_LENGTH}}`} maxLength={CODE_LENGTH}
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        className="input text-center font-mono text-2xl tracking-[0.5em]" placeholder="••••••"
      />
    </div>
  );
}

export function Message({ msg }: { msg: { kind: "error" | "info"; text: string } | null }) {
  if (!msg) return null;
  return (
    <p className={msg.kind === "error" ? "rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300" : "rounded-xl bg-blue-50 p-3 text-sm text-blue dark:bg-blue/15"}>
      {msg.text}
    </p>
  );
}

export function GoogleButton({ next }: { next: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setErr(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) { setErr(friendlyError(error.message)); setBusy(false); }
  }
  return (
    <div className="space-y-2">
      <button type="button" onClick={go} disabled={busy} className="btn-ghost w-full">
        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
        </svg>
        Continue with Google
      </button>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}

export function Divider() {
  return (
    <div className="flex items-center gap-3 text-xs text-ink-soft">
      <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
