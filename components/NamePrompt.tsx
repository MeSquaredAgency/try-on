"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { PrimaryButton, Spark } from "./ui";

/** First-run welcome that asks what to call her (stored only on her phone). */
export function NamePrompt({ open, onDone }: { open: boolean; onDone: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[65] flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-[rgb(29_52_84/0.2)] backdrop-blur-[4px]" />
          <motion.form
            onSubmit={(e) => {
              e.preventDefault();
              onDone(name);
            }}
            className="glass-strong pb-safe relative w-full max-w-md rounded-t-[34px] px-7 pt-9 shadow-lift sm:rounded-[34px]"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            aria-label="Welcome"
          >
            <span aria-hidden className="absolute left-1/2 top-2.5 h-1.5 w-10 -translate-x-1/2 rounded-full bg-ink/15" />
            <p className="flex items-center gap-2 text-accent">
              <Spark size={12} /> <span className="eyebrow !text-accent">Welcome</span>
            </p>
            <h2 className="mt-3 text-balance font-serif text-[clamp(32px,9.5vw,40px)] leading-[1.02] text-ink">
              Let&rsquo;s get you <span className="italic">dressed.</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">What should we call you?</p>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="done"
              placeholder="Your first name"
              aria-label="Your first name"
              className="raised mt-3 h-14 w-full rounded-[18px] px-5 text-[17px] text-ink outline-none placeholder:text-muted/70 focus:border-accent"
            />
            <PrimaryButton type="submit" disabled={!name.trim()} className="mt-5 w-full">
              Continue
            </PrimaryButton>
            <button
              type="button"
              onClick={() => onDone("")}
              className="mx-auto mt-2 block px-4 py-3 text-[14px] font-medium text-muted"
            >
              Not now
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
