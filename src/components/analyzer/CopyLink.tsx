"use client";

import { useState } from "react";

/** Copies the current Analyzer URL, so students can share a filter in WhatsApp groups. */
export function CopyLink() {
  const [done, setDone] = useState(false);
  async function copy() {
    const url = window.location.href;
    try {
      if (navigator.share && /Mobi/i.test(navigator.userAgent)) await navigator.share({ title: "Paperwise", url });
      else { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); }
    } catch { /* user cancelled */ }
  }
  return (
    <button type="button" onClick={copy} className="btn-ghost btn-sm">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>
      {done ? "Link copied" : "Share filter"}
    </button>
  );
}
