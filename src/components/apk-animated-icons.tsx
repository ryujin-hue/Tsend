"use client";

import { useId } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const ICON_EASE = [0.22, 1, 0.36, 1] as const;

interface ApkIconProps {
  active?: boolean;
  className?: string;
}

/**
 * Official Tsend "Media-Send Prism" logo wrapped in SVG with a unique `useId()`
 * clip-path reveal + two-stage entrance (frame slide -> dart unfold).
 */
export function TsendBrandRevealIcon({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const clipId = `tsend-brand-clip-${uid}`;
  const bgId = `tsend-brand-bg-${uid}`;
  const sheenId = `tsend-brand-sheen-${uid}`;
  const lowerId = `tsend-brand-lower-${uid}`;

  return (
    <motion.svg
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={cn("h-20 w-20", className)}
      initial={{ scale: 0.86, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.45, ease: ICON_EASE }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="16" y="16" width="480" height="480" rx="116" />
        </clipPath>
        <linearGradient id={bgId} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="52%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0c4a6e" />
        </linearGradient>
        <linearGradient id={sheenId} x1="64" y1="32" x2="448" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={lowerId} x1="228" y1="284" x2="360" y2="200" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="100%" stopColor="#e0f2fe" />
        </linearGradient>
      </defs>

      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${bgId})`} />
      <rect
        x="17"
        y="17"
        width="478"
        height="478"
        rx="115"
        stroke={`url(#${sheenId})`}
        strokeWidth="2.5"
      />

      <g clipPath={`url(#${clipId})`}>
        {/* Stacked media frame (Stage 1: settle in from top-left) */}
        <motion.g
          transform="rotate(-8 190 190)"
          initial={{ opacity: 0, x: -16, y: -12 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: ICON_EASE }}
        >
          <rect
            x="92"
            y="102"
            width="184"
            height="162"
            rx="34"
            fill="#ffffff"
            fillOpacity="0.16"
            stroke="#ffffff"
            strokeOpacity="0.34"
            strokeWidth="8"
          />
        </motion.g>

        {/* Paper-plane send prism (Stage 2: glide into lockup) */}
        <motion.g
          initial={{ opacity: 0, x: -24, y: 20, scale: 0.92 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.16, ease: ICON_EASE }}
        >
          <path
            d="M108 232 L404 108 L234 278 Z"
            fill="#ffffff"
            stroke="#ffffff"
            strokeWidth="8"
            strokeLinejoin="round"
          />
          <path
            d="M234 278 L404 108 L280 404 Z"
            fill={`url(#${lowerId})`}
            stroke="#e0f2fe"
            strokeWidth="8"
            strokeLinejoin="round"
          />
          <path
            d="M234 278 L404 108"
            stroke="#0284c7"
            strokeOpacity="0.28"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </motion.g>
      </g>
    </motion.svg>
  );
}

/** Home icon: Stage 1 clipped roof/body fill reveal, Stage 2 calm settle. */
export function ApkHomeIcon({ active = false, className }: ApkIconProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `apk-home-clip-${uid}`;

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
      animate={active ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: ICON_EASE }}
    >
      <defs>
        <clipPath id={clipId}>
          <motion.rect
            x="0"
            y="0"
            width="24"
            height="24"
            initial={false}
            animate={{ scaleY: active ? 1 : 0 }}
            style={{ transformOrigin: "12px 21px" }}
            transition={{ duration: 0.24, ease: ICON_EASE }}
          />
        </clipPath>
      </defs>
      <path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        clipPath={`url(#${clipId})`}
      />
      <path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
}

/** Upload icon: Stage 1 arrow lift out of tray, Stage 2 settle. */
export function ApkUploadIcon({ active = false, className }: ApkIconProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `apk-upload-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="24" height="17" />
        </clipPath>
      </defs>
      <motion.g
        clipPath={`url(#${clipId})`}
        animate={active ? { y: -1.8 } : { y: 0 }}
        transition={{ duration: 0.24, ease: ICON_EASE }}
      >
        <path
          d="M12 15V4m0 0L8 8m4-4 4 4"
          stroke="currentColor"
          strokeWidth={active ? 2.1 : 1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>
      <path
        d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Send icon: Stage 1 paper-plane launch nudge + masked fill, Stage 2 settle. */
export function ApkSendIcon({ active = false, className }: ApkIconProps) {
  const uid = useId().replace(/:/g, "");
  const maskId = `apk-send-mask-${uid}`;

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
      animate={active ? { x: 1, y: -1, scale: 1.06 } : { x: 0, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: ICON_EASE }}
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="white" />
          <path d="M21 3L10 14" stroke="black" strokeWidth="1.5" />
        </mask>
      </defs>
      <motion.path
        d="M21 3L14.2 21l-3.6-7.6L3 9.8 21 3Z"
        fill="currentColor"
        mask={`url(#${maskId})`}
        initial={false}
        animate={{ fillOpacity: active ? 0.22 : 0 }}
        transition={{ duration: 0.22, ease: ICON_EASE }}
      />
      <path
        d="M21 3L14.2 21l-3.6-7.6L3 9.8 21 3Z"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 3L10.6 13.4"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

/** History icon: Stage 1 hand rotation & ring highlight, Stage 2 calm rest. */
export function ApkHistoryIcon({ active = false, className }: ApkIconProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `apk-history-clip-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="8.5" />
        </clipPath>
      </defs>
      <motion.circle
        cx="12"
        cy="12"
        r="8.5"
        fill="currentColor"
        clipPath={`url(#${clipId})`}
        initial={false}
        animate={{ fillOpacity: active ? 0.16 : 0 }}
        transition={{ duration: 0.22, ease: ICON_EASE }}
      />
      <path
        d="M3.6 11a8.5 8.5 0 1 1 .8 4.4M3.5 6.5V11H8"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <motion.path
        d="M12 7.5V12l3 1.8"
        stroke="currentColor"
        strokeWidth={active ? 2 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ transformOrigin: "12px 12px" }}
        initial={false}
        animate={{ rotate: active ? 18 : 0 }}
        transition={{ duration: 0.26, ease: ICON_EASE }}
      />
    </svg>
  );
}

/** More icon: Stage 1 subtle dot spread, Stage 2 rest. */
export function ApkMoreIcon({ active = false, className }: ApkIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
    >
      <motion.circle
        cx="5.5"
        cy="12"
        r={active ? 1.9 : 1.65}
        fill="currentColor"
        animate={active ? { cx: 4.8 } : { cx: 5.5 }}
        transition={{ duration: 0.2, ease: ICON_EASE }}
      />
      <motion.circle
        cx="12"
        cy="12"
        r={active ? 2.1 : 1.65}
        fill="currentColor"
        transition={{ duration: 0.2, ease: ICON_EASE }}
      />
      <motion.circle
        cx="18.5"
        cy="12"
        r={active ? 1.9 : 1.65}
        fill="currentColor"
        animate={active ? { cx: 19.2 } : { cx: 18.5 }}
        transition={{ duration: 0.2, ease: ICON_EASE }}
      />
    </svg>
  );
}
