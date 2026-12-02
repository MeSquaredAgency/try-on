"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import type { ReactNode, SVGProps } from "react";

const press = { scale: 0.97 };
const spring = { type: "spring", stiffness: 520, damping: 32 } as const;

type ButtonProps = Omit<HTMLMotionProps<"button">, "children"> & { children?: ReactNode };

/** Navy pill: the one main action on a screen. */
export function PrimaryButton({ className = "", children, ...props }: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={props.disabled ? undefined : press}
      transition={spring}
      className={`bg-primary-grad flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[16px] font-bold tracking-[0.01em] text-on-primary shadow-glow ring-1 ring-inset ring-white/45 transition-[color,box-shadow,opacity] disabled:bg-none disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-fg)] disabled:shadow-none disabled:ring-0 ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

/** Frosted pill for secondary actions. */
export function GlassButton({ className = "", children, ...props }: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={props.disabled ? undefined : press}
      transition={spring}
      className={`raised flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-semibold text-ink shadow-soft disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

/** Round frosted icon button (header controls). Always 44px for easy tapping. */
export function GlassIconButton({ className = "", children, ...props }: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      transition={spring}
      className={`glass flex h-11 w-11 items-center justify-center rounded-full text-ink shadow-soft ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`eyebrow ${className}`}>{children}</p>;
}

/** A coat hanger in Lucide's line style (Lucide has no hanger). */
export function HangerIcon({ size = 24, strokeWidth = 1.75, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M10 6.2a2 2 0 1 1 2 2v1.6" />
      <path d="M12 9.8 3.4 15.9c-.9.6-.5 1.9.6 1.9h16c1.1 0 1.5-1.3.6-1.9L12 9.8Z" />
    </svg>
  );
}

/** Small four-point star used as a decorative accent. */
export function Spark({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <path fill="currentColor" d="M12 2c.5 4.6 2.4 7.6 7.5 10-5.1 2.4-7 5.4-7.5 10-.5-4.6-2.4-7.6-7.5-10C9.6 9.6 11.5 6.6 12 2Z" />
    </svg>
  );
}
