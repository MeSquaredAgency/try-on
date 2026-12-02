"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Check, ChevronDown, ChevronLeft, Copy, LogOut, Pencil, Share, SquarePlus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { getPref, setPref } from "@/lib/store";
import { Eyebrow, HangerIcon } from "@/components/ui";

interface Info {
  inboxUrl: string;
  inboxToken: string | null;
  inboxReady: boolean;
  engine: string;
  aiReady: boolean;
  model: string;
  hqModel: string;
  dailyLimit: number;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <Eyebrow className="mb-2.5">{title}</Eyebrow>
      <div className="glass overflow-hidden rounded-[24px] shadow-soft">{children}</div>
    </section>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 border-t border-line px-5 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-muted">{label}</p>
        <p className="mt-0.5 truncate [font-family:ui-monospace,SFMono-Regular,Menlo,monospace] text-[13px] leading-snug text-ink">{value}</p>
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            // the value is selectable as a fallback
          }
        }}
        className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${
          copied ? "bg-ring text-white" : "bg-pastel-2 text-accent"
        }`}
      >
        {copied ? <Check size={14} strokeWidth={2.4} /> : <Copy size={14} strokeWidth={2} />}
        {copied ? "Copied" : "Copy"}
      </motion.button>
    </div>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 border-t border-line px-5 py-4 first:border-t-0">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pastel-2 text-[13px] font-bold text-accent">
        {n}
      </span>
      <div className="flex-1 text-[15px] leading-relaxed text-ink-soft [&_b]:font-semibold [&_b]:text-ink">{children}</div>
    </li>
  );
}

export default function SetupPage() {
  const [info, setInfo] = useState<Info | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [test, setTest] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/setup-info", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Info | null) => {
        setInfo(data);
        setName(getPref("name", ""));
      })
      .catch(() => setInfo(null));
  }, []);

  async function sendTest() {
    if (!info?.inboxToken) return;
    setTest("Sending…");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 400;
      const ctx = canvas.getContext("2d")!;
      const g = ctx.createLinearGradient(0, 0, 0, 400);
      g.addColorStop(0, "#cfe2f4");
      g.addColorStop(1, "#c3c8ee");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 300, 400);
      ctx.fillStyle = "#1d2b3f";
      ctx.font = "italic 30px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("Inbox test", 150, 210);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/jpeg", 0.9));
      const form = new FormData();
      form.append("file", blob, "test.jpg");
      const r = await fetch("/api/inbox", { method: "POST", headers: { "x-inbox-token": info.inboxToken }, body: form });
      const json = (await r.json()) as { message?: string; error?: string };
      setTest(r.ok ? "Sent ✓ It's waiting in “The look” on the home screen." : (json.error ?? "That didn't work."));
    } catch {
      setTest("That didn't work. Check your connection.");
    }
  }

  return (
    <main className="pt-safe pb-safe mx-auto max-w-xl px-5 pb-16">
      <header className="flex items-center gap-3 pb-2 pt-2">
        <Link
          href="/"
          aria-label="Back"
          className="glass flex h-11 w-11 items-center justify-center rounded-full text-ink shadow-soft"
        >
          <ChevronLeft size={22} strokeWidth={1.7} />
        </Link>
      </header>
      <h1 className="mt-3 font-serif text-[44px] leading-none text-ink">Settings</h1>

      <Group title="You">
        <label className="flex items-center gap-3 px-5 py-4">
          <span className="w-16 text-[15px] font-semibold text-ink">Name</span>
          <input
            value={name ?? ""}
            onChange={(e) => {
              setName(e.target.value);
              setPref("name", e.target.value.trim().slice(0, 40));
              setPref("nameAsked", "1");
            }}
            maxLength={40}
            placeholder="What should we call you?"
            autoCapitalize="words"
            className="min-w-0 flex-1 bg-transparent text-right text-[16px] text-ink outline-none placeholder:text-muted/70"
          />
          <Pencil size={15} strokeWidth={1.8} className="shrink-0 text-muted" />
        </label>
      </Group>

      <Group title="Add to your Home Screen">
        <div className="flex items-start gap-4 px-5 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-pastel-2 text-accent">
            <SquarePlus size={22} strokeWidth={1.6} />
          </span>
          <p className="text-[15px] leading-relaxed text-ink-soft">
            In Safari, tap <Share size={15} strokeWidth={2} className="inline -translate-y-0.5 text-accent" />{" "}
            <b className="font-semibold text-ink">Share</b>, then <b className="font-semibold text-ink">Add to Home Screen</b>.
            Open it from the icon from now on. It feels like an app, and your photos stay saved.
          </p>
        </div>
      </Group>

      <section className="mt-8">
        <Eyebrow className="mb-2.5">Share Sheet shortcut</Eyebrow>
        <div className="glass rounded-[24px] px-5 py-5 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-pastel-2 text-accent">
              <HangerIcon size={22} strokeWidth={1.6} />
            </span>
            <div>
              <p className="text-[16px] font-semibold leading-tight text-ink">“Try On” in the Share Sheet</p>
              <p className="text-[13px] text-muted">Send any image straight here · 2-minute setup</p>
            </div>
          </div>
        </div>

        {info === null ? (
          <div className="skeleton mt-3 h-24 rounded-[24px]" />
        ) : !info.inboxReady || !info.inboxToken ? (
          <p className="glass mt-3 rounded-[24px] px-5 py-4 text-[14px] text-ink-soft">
            The inbox isn’t switched on yet. It needs a Vercel Blob store and an <code>INBOX_TOKEN</code>.
          </p>
        ) : (
          <>
            <div className="glass mt-3 overflow-hidden rounded-[24px] shadow-soft">
              <CopyRow label="URL" value={info.inboxUrl} />
              <CopyRow label="Token" value={info.inboxToken} />
            </div>
            <details className="group mt-3">
              <summary className="glass flex cursor-pointer list-none items-center justify-between rounded-[24px] px-5 py-4 text-[15px] font-semibold text-ink shadow-soft group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
                Set it up · 6 quick steps
                <ChevronDown size={18} strokeWidth={1.8} className="text-muted transition-transform group-open:rotate-180" />
              </summary>
            <ol className="glass overflow-hidden rounded-b-[24px] border-t-0 shadow-soft">
              <Step n={1}>
                Open the <b>Shortcuts</b> app and tap <b>+</b>. Name it <b>Try On</b>.
              </Step>
              <Step n={2}>
                Tap <b>ⓘ</b> and turn on <b>Show in Share Sheet</b>. Set it to receive <b>Images</b> only.
              </Step>
              <Step n={3}>
                Add <b>Resize Image</b>. Tap <b>Size</b>, switch to <b>Longest Edge</b>, and enter <b>1536</b>. If you
                don’t see that, use width <b>1080</b>.
              </Step>
              <Step n={4}>
                Add <b>Convert Image</b>, set to <b>JPEG</b>.
              </Step>
              <Step n={5}>
                Add <b>Get Contents of URL</b> and paste the <b>URL</b>. Under <b>Show More</b>:
                <span className="mt-1.5 block text-[14px] text-muted">
                  Method <b>POST</b> · Header <b>x-inbox-token</b> = the <b>Token</b> · Request Body <b>Form</b>, field
                  type <b>File</b>, key <b>file</b>, value <i>Converted Image</i>
                </span>
              </Step>
              <Step n={6}>
                Add <b>Show Notification</b>: <b>Sent to Try On ✓</b>
              </Step>
            </ol>
            </details>
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              Instagram and TikTok usually share a link, not the picture. Take a screenshot, tap its preview, then
              Share → <b className="text-ink-soft">Try On</b>.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={sendTest}
              className="raised mt-4 h-12 w-full rounded-full text-[15px] font-semibold text-accent shadow-soft"
            >
              Send a test image
            </motion.button>
            {test && <p className="mt-2 text-center text-[13px] text-muted">{test}</p>}
          </>
        )}
      </section>

      {info && (
        <Group title="Account">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
              Advanced
              <ChevronDown size={18} strokeWidth={1.8} className="text-muted transition-transform group-open:rotate-180" />
            </summary>
          <div className="space-y-1 px-5 pb-4 text-[13px] leading-relaxed text-muted">
            <p>
              Stylist: {info.aiReady ? "ready" : "missing GEMINI_API_KEY"} ·{" "}
              {info.engine === "mock" ? "test mode" : info.model}
            </p>
            <p>Studio quality: {info.hqModel}</p>
            <p>Daily limit: {info.dailyLimit} images</p>
          </div>
          </details>
          <button
            type="button"
            className="flex w-full items-center gap-2.5 border-t border-line px-5 py-4 text-[15px] font-semibold text-danger"
            onClick={async () => {
              await fetch("/api/logout", { method: "POST" });
              // Full reload on purpose after clearing the session cookie.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/login";
            }}
          >
            <LogOut size={18} strokeWidth={1.8} /> Log out
          </button>
        </Group>
      )}
    </main>
  );
}
