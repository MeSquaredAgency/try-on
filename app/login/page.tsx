"use client";

import { useState } from "react";

export default function LoginPage() {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? "Couldn't log in.");
        return;
      }
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pt-safe flex min-h-svh flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- static icon */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto mb-5 h-20 w-20 rounded-[22px] shadow-md" />
        <h1 className="font-serif text-4xl">Try On</h1>
        <p className="mt-1 text-muted">Any outfit, on your own photo.</p>
        <form onSubmit={submit} className="mt-8 space-y-3">
          <input
            type="password"
            autoComplete="current-password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Passcode"
            aria-label="Passcode"
            className="w-full rounded-full border border-line bg-surface px-5 py-3.5 text-center outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || !passcode}
            className="w-full rounded-full bg-accent py-3.5 font-semibold text-accent-ink disabled:opacity-50"
          >
            {busy ? "Checking…" : "Open"}
          </button>
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        </form>
      </div>
    </main>
  );
}
