"use client";

import { motion, useAnimation } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Spark } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";

export default function LoginPage() {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shake = useAnimation();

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
        setError(json.error ?? "Couldn't open the app.");
        shake.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.45 } });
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
    <main className="pt-safe pb-safe relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-7">
      {/* drifting pastel sky */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="animate-drift-a absolute -left-1/4 -top-1/4 h-[70vh] w-[70vh] rounded-full bg-[#bcd6f0] opacity-60 blur-3xl dark:bg-[#1d3a5c]" />
        <div className="animate-drift-b absolute -right-1/4 top-1/4 h-[60vh] w-[60vh] rounded-full bg-[#d3d3f3] opacity-60 blur-3xl dark:bg-[#272a5a]" />
        <div className="animate-drift-a absolute -bottom-1/4 left-1/5 h-[55vh] w-[55vh] rounded-full bg-[#dcecf9] opacity-70 blur-3xl dark:bg-[#132a44]" />
      </div>

      <motion.div
        className="w-full max-w-sm text-center"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static icon */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto h-[88px] w-[88px] rounded-[24px] shadow-lift" />
        <p className="mt-8 flex items-center justify-center gap-2 text-accent">
          <Spark size={10} />
          <span className="eyebrow whitespace-nowrap !text-accent max-[360px]:!tracking-[0.1em]">Your personal dressing room</span>
          <Spark size={10} />
        </p>
        <h1 className="mt-3 font-serif text-[58px] leading-none tracking-[-0.01em] text-ink">{APP_NAME}</h1>
        <p className="mx-auto mt-4 max-w-[26ch] font-serif text-[20px] italic leading-snug text-ink-soft">
          Any outfit you love, on you.
        </p>

        <motion.form onSubmit={submit} animate={shake} className="mt-11">
          <div className="glass-strong flex items-center gap-2 rounded-full p-1.5 pl-6 shadow-lift">
            <input
              type="password"
              autoComplete="current-password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Passcode"
              aria-label="Passcode"
              className="min-w-0 flex-1 bg-transparent text-[17px] tracking-[0.04em] text-ink outline-none placeholder:tracking-normal placeholder:text-muted/80"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.92 }}
              disabled={busy || !passcode}
              aria-label="Enter"
              className="bg-primary-grad flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-on-primary shadow-glow transition-colors disabled:bg-none disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-fg)] disabled:shadow-none"
            >
              {busy ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <ArrowRight size={20} strokeWidth={2} />
              )}
            </motion.button>
          </div>
          <p className="mt-4 min-h-5 text-[14px] text-danger" role="alert">
            {error}
          </p>
        </motion.form>
      </motion.div>
    </main>
  );
}
