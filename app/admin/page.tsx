"use client";

import { motion } from "motion/react";
import {
  Check,
  ChevronDown,
  CircleAlert,
  CloudDownload,
  CloudUpload,
  Copy,
  Eraser,
  LogOut,
  Share,
  SquarePlus,
  WandSparkles,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { backupNow, deleteBackup, fetchRemote, restoreFromBackup } from "@/lib/backup";
import { listInbox, removeInboxItem } from "@/lib/client-api";
import { clearEverything } from "@/lib/store";
import { BackLink, Group, TipRow } from "@/components/settings-ui";
import { Eyebrow, HangerIcon } from "@/components/ui";

// Setup for the person who set the app up, not for her: the Share Sheet
// Shortcut details, the AI status, "Start fresh" and Log out. Nothing links
// here except a long-press on the "Settings" title; the passcode still applies.

interface Info {
  inboxUrl: string;
  inboxToken: string | null;
  inboxReady: boolean;
  engine: string;
  aiReady: boolean;
  model: string;
  hqModel: string;
  dailyLimit: number;
  imageSize: string;
  faceRestore: boolean;
  visionModel: string;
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

function StatusRow({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 first:border-t-0">
      <span className="text-[15px] font-semibold text-ink">{label}</span>
      <span className={`flex min-w-0 items-center gap-1.5 text-right text-[14px] ${ok === false ? "text-danger" : "text-muted"}`}>
        {ok === true && <Check size={15} strokeWidth={2.4} className="shrink-0 text-accent" />}
        {ok === false && <CircleAlert size={15} strokeWidth={2} className="shrink-0" />}
        <span className="truncate">{value}</span>
      </span>
    </div>
  );
}

type BackupState =
  | { state: "loading" }
  | { state: "off" }
  | { state: "error" }
  | { state: "ready"; looks: number; photos: number; at: number | null };

const when = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function AdminPage() {
  const [info, setInfo] = useState<Info | null>(null);
  const [test, setTest] = useState<string | null>(null);
  const [reset, setReset] = useState<"idle" | "confirm" | "working">("idle");
  const [backup, setBackup] = useState<BackupState>({ state: "loading" });
  const [backupBusy, setBackupBusy] = useState<"saving" | "restoring" | null>(null);
  const [backupNote, setBackupNote] = useState<string | null>(null);

  async function loadBackup() {
    try {
      const remote = await fetchRemote();
      if (!remote.enabled) return setBackup({ state: "off" });
      const m = remote.manifest;
      setBackup({ state: "ready", looks: m?.looks.length ?? 0, photos: m?.photos.length ?? 0, at: m?.updatedAt ?? null });
    } catch {
      setBackup({ state: "error" });
    }
  }

  useEffect(() => {
    fetch("/api/setup-info", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Info | null) => setInfo(data))
      .catch(() => setInfo(null));
    const t = setTimeout(loadBackup, 0);
    return () => clearTimeout(t);
  }, []);

  async function saveNow() {
    setBackupBusy("saving");
    setBackupNote(null);
    const result = await backupNow();
    setBackupBusy(null);
    if (result.ok) setBackupNote("Backed up ✓");
    else if (result.reason === "empty") setBackupNote("Nothing on this phone to back up yet.");
    else if (result.reason === "off") setBackupNote("The backup needs a Vercel Blob store.");
    else setBackupNote("Couldn't back up just now. It will try again after the next change.");
    await loadBackup();
  }

  async function restoreHere() {
    setBackupBusy("restoring");
    setBackupNote(null);
    try {
      await restoreFromBackup();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/";
    } catch (err) {
      setBackupBusy(null);
      setBackupNote((err as Error).message || "Couldn't restore. Try again.");
    }
  }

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

  async function startFresh() {
    if (reset === "idle") return setReset("confirm");
    if (reset !== "confirm") return;
    setReset("working");
    try {
      const items = (await listInbox().catch(() => null)) ?? [];
      await Promise.all(items.map((item) => removeInboxItem(item.id).catch(() => undefined)));
      await deleteBackup();
      await clearEverything();
      // Full reload so the home screen starts from an empty dressing room.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/";
    } catch {
      setReset("idle");
      setTest("Couldn't clear everything. Try again.");
    }
  }

  return (
    <main className="pt-safe pb-safe mx-auto max-w-xl px-5 pb-16">
      <header className="flex items-center gap-3 pb-2 pt-2">
        <BackLink href="/setup" />
      </header>
      <Eyebrow className="mt-3">Only you see this page</Eyebrow>
      <h1 className="mt-2 font-serif text-[44px] leading-none text-ink">Setup</h1>

      <Group title="Stylist">
        {info === null ? (
          <div className="skeleton h-[148px]" />
        ) : (
          <>
            <StatusRow
              label="AI"
              ok={info.aiReady}
              value={info.aiReady ? (info.engine === "mock" ? "Ready (test mode)" : "Ready") : "Missing GEMINI_API_KEY"}
            />
            <StatusRow label="Standard" value={info.engine === "mock" ? "mock" : info.model} />
            <StatusRow label="Studio quality" value={info.engine === "mock" ? "mock" : info.hqModel} />
            <StatusRow label="Image size" value={info.imageSize} />
            <StatusRow
              label="Keep her face"
              ok={info.faceRestore}
              value={info.faceRestore ? `On · ${info.engine === "mock" ? "mock" : info.visionModel}` : "Off (FACE_RESTORE=off)"}
            />
            <StatusRow label="Daily limit" value={`${info.dailyLimit} images`} />
          </>
        )}
      </Group>

      <Group title="Her backup">
        {backup.state === "loading" ? (
          <div className="skeleton h-[148px]" />
        ) : backup.state === "off" ? (
          <StatusRow label="Backup" ok={false} value="Off: needs a Vercel Blob store" />
        ) : backup.state === "error" ? (
          <StatusRow label="Backup" ok={false} value="Couldn't check right now" />
        ) : (
          <>
            <StatusRow
              label="Backup"
              ok={backup.at !== null}
              value={backup.at !== null ? "On · automatic" : "Nothing saved yet"}
            />
            <StatusRow label="Last saved" value={backup.at !== null ? when.format(backup.at) : "–"} />
            <StatusRow label="In the backup" value={`${plural(backup.looks, "look")} · ${plural(backup.photos, "photo")}`} />
          </>
        )}
        <button
          type="button"
          onClick={saveNow}
          disabled={backupBusy !== null || backup.state === "off"}
          className="flex w-full items-center gap-2.5 border-t border-line px-5 py-4 text-[15px] font-semibold text-accent disabled:opacity-50"
        >
          <CloudUpload size={18} strokeWidth={1.8} />
          {backupBusy === "saving" ? "Backing up…" : "Back up now"}
        </button>
        <button
          type="button"
          onClick={restoreHere}
          disabled={backupBusy !== null || backup.state !== "ready" || backup.at === null}
          className="flex w-full items-center gap-2.5 border-t border-line px-5 py-4 text-[15px] font-semibold text-accent disabled:opacity-50"
        >
          <CloudDownload size={18} strokeWidth={1.8} />
          {backupBusy === "restoring" ? "Restoring…" : "Restore to this phone"}
        </button>
      </Group>
      <p className="mt-2 px-1 text-[13px] leading-relaxed text-muted">
        {backupNote ??
          "Saves automatically after every change. On a new iPhone, the app offers to bring everything back."}
      </p>

      <Group title="Her Home Screen">
        <TipRow icon={<SquarePlus size={22} strokeWidth={1.6} />}>
          On her iPhone, open the app in Safari, enter the passcode, then tap{" "}
          <Share size={15} strokeWidth={2} className="inline -translate-y-0.5 text-accent" /> <b>Share</b> →{" "}
          <b>Add to Home Screen</b>. Open it from the icon from then on, so her photos stay saved.
        </TipRow>
      </Group>

      <section className="mt-8">
        <Eyebrow className="mb-2.5">Share Sheet shortcut</Eyebrow>
        <div className="glass rounded-[24px] px-5 py-5 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-pastel-2 text-accent">
              <HangerIcon size={22} strokeWidth={1.6} />
            </span>
            <div>
              <p className="text-[16px] font-semibold leading-tight text-ink">“Try On” in her Share Sheet</p>
              <p className="text-[13px] text-muted">Send any image straight to the app · 2-minute setup</p>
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
                Set it up on her iPhone · 6 steps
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
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={sendTest}
              className="raised mt-4 h-12 w-full rounded-full text-[15px] font-semibold text-accent shadow-soft"
            >
              Send a test image
            </motion.button>
          </>
        )}
        {test && <p className="mt-2 text-center text-[13px] text-muted">{test}</p>}
      </section>

      <Group title="Before you give it to her">
        <TipRow icon={<WandSparkles size={21} strokeWidth={1.6} />}>
          Try it once yourself, then tap <b>Start fresh</b> so she opens an empty dressing room. It also clears your
          test looks from the online backup.
        </TipRow>
        <button
          type="button"
          onClick={startFresh}
          disabled={reset === "working"}
          className={`flex w-full items-center gap-2.5 border-t border-line px-5 py-4 text-[15px] font-semibold transition-colors ${
            reset === "confirm" ? "bg-danger text-on-danger" : "text-accent"
          }`}
        >
          <Eraser size={18} strokeWidth={1.8} />
          {reset === "working"
            ? "Clearing…"
            : reset === "confirm"
              ? "Tap again to clear this phone and the online backup"
              : "Start fresh"}
        </button>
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
    </main>
  );
}
