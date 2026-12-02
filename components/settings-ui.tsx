"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Eyebrow } from "./ui";

/** A titled card group, as on iOS Settings. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <Eyebrow className="mb-2.5">{title}</Eyebrow>
      <div className="glass overflow-hidden rounded-[24px] shadow-soft">{children}</div>
    </section>
  );
}

/** One row inside a Group: a soft icon tile next to a short piece of text. */
export function TipRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 border-t border-line px-5 py-4 first:border-t-0">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-pastel-2 text-accent">{icon}</span>
      <div className="flex-1 text-[15px] leading-relaxed text-ink-soft [&_b]:font-semibold [&_b]:text-ink">{children}</div>
    </div>
  );
}

export function BackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="glass flex h-11 w-11 items-center justify-center rounded-full text-ink shadow-soft"
    >
      <ChevronLeft size={22} strokeWidth={1.7} />
    </Link>
  );
}
