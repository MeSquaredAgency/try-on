"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BackIcon } from "@/components/icons";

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

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl border border-line bg-bg p-3">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-sm">{value}</code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              // ignore; the value is selectable
            }
          }}
          className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
        {n}
      </span>
      <div className="flex-1 leading-relaxed">{children}</div>
    </li>
  );
}

export default function SetupPage() {
  const [info, setInfo] = useState<Info | null>(null);
  const [test, setTest] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/setup-info", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setInfo)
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
      ctx.fillStyle = "#a9503b";
      ctx.fillRect(0, 0, 300, 400);
      ctx.fillStyle = "#fff";
      ctx.font = "28px sans-serif";
      ctx.fillText("Inbox test", 80, 210);
      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/jpeg", 0.9));
      const form = new FormData();
      form.append("file", blob, "test.jpg");
      const r = await fetch("/api/inbox", { method: "POST", headers: { "x-inbox-token": info.inboxToken }, body: form });
      const json = (await r.json()) as { message?: string; error?: string };
      setTest(r.ok ? `${json.message} Go back: it should be in the outfit inbox.` : (json.error ?? "Failed"));
    } catch {
      setTest("Failed to send.");
    }
  }

  return (
    <main className="pt-safe pb-safe mx-auto max-w-xl px-4">
      <header className="mb-4 flex items-center gap-1">
        <Link href="/" className="-ml-2 flex items-center gap-0.5 p-2 text-accent">
          <BackIcon /> <span className="text-[15px]">Back</span>
        </Link>
      </header>
      <h1 className="font-serif text-3xl">Setup</h1>

      <section className="mt-5 rounded-3xl bg-surface p-5">
        <h2 className="font-serif text-xl">1 · Add to Home Screen</h2>
        <p className="mt-2 leading-relaxed text-muted">
          In Safari tap <b className="text-ink">Share</b> → <b className="text-ink">Add to Home Screen</b>. Open Try On
          from the icon from now on. It runs full-screen and your photos stay saved on this phone.
        </p>
      </section>

      <section className="mt-4 rounded-3xl bg-surface p-5">
        <h2 className="font-serif text-xl">2 · “Try On” in the Share Sheet</h2>
        <p className="mt-2 leading-relaxed text-muted">
          A one-time Shortcut lets you send any image straight to the app. It takes about 2 minutes.
        </p>

        {info === null ? (
          <p className="mt-4 text-sm text-muted">Loading…</p>
        ) : !info.inboxReady || !info.inboxToken ? (
          <p className="mt-4 rounded-2xl bg-accent-soft p-3 text-sm">
            The inbox isn’t switched on yet. The app owner needs to link a Vercel Blob store and set{" "}
            <code>INBOX_TOKEN</code>.
          </p>
        ) : (
          <>
            <div className="mt-4 space-y-2">
              <CopyRow label="URL" value={info.inboxUrl} />
              <CopyRow label="Token" value={info.inboxToken} />
            </div>
            <ol className="mt-5 space-y-3 text-[15px]">
              <Step n={1}>
                Open the <b>Shortcuts</b> app → <b>+</b> (new shortcut). Name it <b>Try On</b>.
              </Step>
              <Step n={2}>
                Tap the <b>ⓘ</b> (or the name at the top) → turn on <b>Show in Share Sheet</b>. Set it to receive{" "}
                <b>Images</b> only.
              </Step>
              <Step n={3}>
                Add the action <b>Resize Image</b> for <i>Shortcut Input</i>. Tap <b>Size</b> and switch it to{" "}
                <b>Longest Edge</b>, then enter <b>1536</b>. If you don’t see that option, set the width to{" "}
                <b>1080</b> and leave height on Auto.
              </Step>
              <Step n={4}>
                Add <b>Convert Image</b>: convert <i>Resized Image</i> to <b>JPEG</b>.
              </Step>
              <Step n={5}>
                Add <b>Get Contents of URL</b>. Paste the <b>URL</b> above. Tap <b>Show More</b>:
                <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
                  <li>
                    Method: <b className="text-ink">POST</b>
                  </li>
                  <li>
                    Headers → Add: key <b className="text-ink">x-inbox-token</b>, value: paste the <b className="text-ink">Token</b>
                  </li>
                  <li>
                    Request Body: <b className="text-ink">Form</b> → Add new field → <b className="text-ink">File</b>, key{" "}
                    <b className="text-ink">file</b>, value: <i>Converted Image</i>
                  </li>
                </ul>
              </Step>
              <Step n={6}>
                Add <b>Show Notification</b> with the text <b>Sent to Try On ✓</b>. Done.
              </Step>
            </ol>
            <div className="mt-5 rounded-2xl bg-bg p-4 text-sm leading-relaxed text-muted">
              <p className="font-medium text-ink">Using it</p>
              <p className="mt-1">
                From Photos or Safari: Share → <b>Try On</b>. Instagram and TikTok usually share a <i>link</i>, not
                the image, so take a screenshot, tap its preview in the corner, then Share → <b>Try On</b>. The image
                appears at the top of “The outfit”.
              </p>
            </div>
            <button
              type="button"
              onClick={sendTest}
              className="mt-4 w-full rounded-full border border-line py-3 text-sm font-medium"
            >
              Send a test image to the inbox
            </button>
            {test && <p className="mt-2 text-center text-sm text-muted">{test}</p>}
          </>
        )}
      </section>

      {info && (
        <section className="mt-4 rounded-3xl bg-surface p-5 text-sm text-muted">
          <h2 className="mb-2 font-serif text-xl text-ink">Status</h2>
          <p>
            AI: {info.aiReady ? "ready" : "missing GEMINI_API_KEY"} ({info.engine === "mock" ? "test mode" : info.model};
            high quality uses {info.hqModel})
          </p>
          <p>Daily limit: {info.dailyLimit} images</p>
          <button
            type="button"
            className="mt-4 text-accent"
            onClick={async () => {
              await fetch("/api/logout", { method: "POST" });
              // Full reload on purpose after clearing the session cookie.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/login";
            }}
          >
            Log out
          </button>
        </section>
      )}
    </main>
  );
}
