"use client";

import type { HTMLMotionProps } from "framer-motion";
import { motion } from "framer-motion";

/** Shared studio motion curve: crisp deceleration, zero bounce. */
export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export const STUDIO_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

/** Fast, GPU-composited container transition for route/page mounts. */
export function StudioPage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Staggered card item capped tightly (< 40ms per item, max 240ms delay). */
export function StudioItem({
  index = 0,
  children,
  className,
  ...props
}: HTMLMotionProps<"div"> & { index?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.18,
        delay: Math.min(index * 0.025, 0.2),
        ease: STUDIO_EASE,
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** Smooth collapsible panel for drawers (e.g. Snake Arcade during transfers). */
export function StudioPanelReveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.99 }}
      transition={{ duration: 0.2, ease: STUDIO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
