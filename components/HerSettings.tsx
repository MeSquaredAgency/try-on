"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Heart, LockKeyhole, Share, SquarePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BackLink, Group, TipRow } from "./settings-ui";
import { HangerIcon, Spark } from "./ui";

/**
 * Her Settings: only what helps her use the app. Everything technical lives on
 * the Setup page (/admin), which opens with a long-press on the "Settings" title.
 */
export function HerSettings() {
  const router = useRouter();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [inboxReady, setInboxReady] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const t = setTimeout(() => setInstalled(standalone), 0);
    fetch("/api/setup-info", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { inboxReady?: boolean } | null) => setInboxReady(Boolean(data?.inboxReady)))
      .catch(() => undefined);
    return () => clearTimeout(t);
  }, []);

  const startHold = () => {
    hold.current = setTimeout(() => router.push("/admin"), 900);
  };
  const endHold = () => {
    if (hold.current) clearTimeout(hold.current);
  };

  return (
    <main className="pt-safe pb-safe mx-auto max-w-xl px-5 pb-16">
      <header className="flex items-center gap-3 pb-2 pt-2">
        <BackLink href="/" />
      </header>
      <h1
        className="no-callout mt-3 font-serif text-[44px] leading-none text-ink"
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onContextMenu={(e) => e.preventDefault()}
      >
        Settings
      </h1>

      {installed === false && (
        <Group title="Add to your Home Screen">
          <TipRow icon={<SquarePlus size={22} strokeWidth={1.6} />}>
            In Safari, tap <Share size={15} strokeWidth={2} className="inline -translate-y-0.5 text-accent" />{" "}
            <b>Share</b>, then <b>Add to Home Screen</b>. Open it from the icon from now on. It feels like an app, and
            your photos stay saved.
          </TipRow>
        </Group>
      )}

      {inboxReady && (
        <Group title="Send outfits from any app">
          <TipRow icon={<HangerIcon size={22} strokeWidth={1.6} />}>
            See something you love? Tap <Share size={15} strokeWidth={2} className="inline -translate-y-0.5 text-accent" />{" "}
            <b>Share</b> → <b>Try On</b>. It’ll be waiting for you in <b>The look</b>.
          </TipRow>
          <TipRow icon={<Heart size={20} strokeWidth={1.6} />}>
            On Instagram or TikTok, take a screenshot first, tap its preview, then Share → <b>Try On</b>.
          </TipRow>
        </Group>
      )}

      <Group title="Your photos">
        <TipRow icon={<LockKeyhole size={20} strokeWidth={1.6} />}>
          Your photos and looks are kept on this iPhone, with a private backup just for you.
        </TipRow>
      </Group>

      <p className="mt-12 flex items-center justify-center gap-2 text-center font-serif text-[19px] italic text-ink-soft">
        <Spark size={11} className="text-accent" />
        Made with love, just for you oun p’pon
        <Spark size={11} className="text-accent" />
      </p>

      {/* A little easter egg: far enough down that she only finds it by scrolling past the end. */}
      <motion.p
        className="mt-[78svh] text-center font-serif text-[22px] italic leading-snug text-ink-soft"
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.9 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      >
        never forget how beautiful you are....
        <br />
        srey sa’at hz
        <Heart size={14} strokeWidth={0} fill="currentColor" className="mx-auto mt-3 block text-accent" aria-hidden />
      </motion.p>
    </main>
  );
}
