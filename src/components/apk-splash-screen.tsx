"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TsendBrandRevealIcon } from "@/components/apk-animated-icons";
import { detectIsApk } from "@/lib/apk";
import { hideNativeSplashScreen } from "@/lib/capacitor";

interface VaraTextSegment {
  text: string;
  fontSize?: number;
  strokeWidth?: number;
  color?: string;
  duration?: number;
  delay?: number;
  textAlign?: "left" | "center" | "right";
  y?: number;
  fromCurrentPosition?: { x?: boolean; y?: boolean };
}

interface VaraInstance {
  ready: (callback: () => void) => void;
  animationEnd: (callback: (id: string | number, obj: { container: HTMLElement }) => void) => void;
}

type VaraConstructor = new (
  container: string,
  fontJsonUrl: string,
  text: VaraTextSegment[],
  options?: Partial<VaraTextSegment>
) => VaraInstance;

const SPLASH_STORAGE_KEY = "apk_splash_shown";
const VARA_SCRIPT_SRC = "/fonts/vara.min.js";
const VARA_FONT_JSON = "/fonts/SatisfySL.json";
const HANDWRITING_DURATION = 1800;
const FALLBACK_EXIT_MS = 2500;

function loadLocalVaraScript(): Promise<VaraConstructor | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const w = window as Window & { Vara?: VaraConstructor };
  if (typeof w.Vara === "function") return Promise.resolve(w.Vara);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${VARA_SCRIPT_SRC}"]`
    );
    const onLoad = () => resolve(w.Vara ?? null);
    const onError = () => resolve(null);

    if (existing) {
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      // In case it already finished loading before we attached listeners.
      if (typeof w.Vara === "function") resolve(w.Vara);
      return;
    }

    const script = document.createElement("script");
    script.src = VARA_SCRIPT_SRC;
    script.async = true;
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    document.head.appendChild(script);
  });
}

/**
 * APK-exclusive Handwriting Splash Screen.
 * - Renders only when `data-platform="android"` (`android.css`) is active and once per session.
 * - Supports tap-to-skip so users are never delayed unnecessarily.
 * - Combines the Tsend Media-Send Prism reveal SVG with Vara.js cursive
 *   handwriting for "TSend" loaded from local `/fonts/vara.min.js` and
 *   `/fonts/SatisfySL.json` (zero external network dependency).
 * - Cleans up all timers, Vara DOM nodes, and listeners on unmount.
 */
export default function ApkSplashScreen() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const skipRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isApk =
      document.documentElement.getAttribute("data-platform") === "android" ||
      detectIsApk();
    if (!isApk) return;

    const params = new URLSearchParams(window.location.search || "");
    const forceSplash = params.get("splash") === "1";

    if (!forceSplash && sessionStorage.getItem(SPLASH_STORAGE_KEY) === "1") {
      void hideNativeSplashScreen(120);
      return;
    }

    // Respect reduced motion: immediately dismiss native splash and skip animation.
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
      void hideNativeSplashScreen(100);
      return;
    }

    sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
    finishedRef.current = false;
    setExiting(false);
    setVisible(true);

    // Hand off seamlessly from the native Capacitor SplashScreen into our
    // animated handwriting overlay with zero double fade.
    void hideNativeSplashScreen(0);

    // Also clear any leftover scroll locks before revealing the app.
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";

    let unmounted = false;
    let exitTimer: number | undefined;
    let unmountTimer: number | undefined;
    let fallbackTimer: number | undefined;

    const triggerExit = (delayMs = 180) => {
      if (finishedRef.current || unmounted) return;
      finishedRef.current = true;
      exitTimer = window.setTimeout(() => {
        if (unmounted) return;
        setExiting(true);
        unmountTimer = window.setTimeout(() => {
          if (!unmounted) setVisible(false);
        }, 380);
      }, delayMs);
    };
    skipRef.current = () => triggerExit(0);

    // Absolute safety fallback so the splash can never trap the user.
    fallbackTimer = window.setTimeout(() => triggerExit(0), FALLBACK_EXIT_MS);

    const startVara = async () => {
      const VaraCtor = await loadLocalVaraScript();
      if (unmounted || !containerRef.current) return;

      // Always clear before instantiating to prevent duplicate SVGs in Strict Mode.
      containerRef.current.innerHTML = "";

      if (!VaraCtor) {
        triggerExit(400);
        return;
      }

      const isDark = document.documentElement.classList.contains("dark");
      const strokeColor = isDark ? "#38bdf8" : "#0284c7";
      const fontSize = window.innerWidth < 400 ? 44 : 52;

      try {
        const vara = new VaraCtor(
          "#apk-handwriting-container",
          VARA_FONT_JSON,
          [
            {
              text: "TSend",
              fontSize,
              strokeWidth: 2.2,
              color: strokeColor,
              duration: HANDWRITING_DURATION,
              textAlign: "center",
              y: 12,
              fromCurrentPosition: { y: false },
            },
          ],
          {
            strokeWidth: 2.2,
            color: strokeColor,
            textAlign: "center",
          }
        );

        vara.ready(() => {
          if (unmounted) return;
          vara.animationEnd(() => {
            triggerExit(220);
          });
        });
      } catch {
        triggerExit(300);
      }
    };

    // Give React one tick to mount `#apk-handwriting-container` inside the overlay.
    const startTimer = window.setTimeout(() => {
      void startVara();
    }, 30);

    return () => {
      unmounted = true;
      window.clearTimeout(startTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(unmountTimer);
      window.clearTimeout(fallbackTimer);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="apk-splash-overlay"
          role="status"
          aria-live="polite"
          aria-label="Memuatkan TSend — ketik untuk langkau"
          onClick={() => skipRef.current?.()}
          initial={{ opacity: 1 }}
          animate={
            exiting
              ? { opacity: 0, scale: 1.02 }
              : { opacity: 1, scale: 1 }
          }
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 z-[120] flex h-[100dvh] w-full cursor-pointer flex-col items-center justify-center bg-background px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] ${
            exiting ? "pointer-events-none" : ""
          }`}
        >
          {/* Subtle cyan radial glow behind the prism mark (GPU opacity only) */}
          <div className="relative flex flex-col items-center">
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 h-36 w-36 rounded-full bg-primary/20 blur-3xl"
              initial={{ opacity: 0.25, scale: 0.85 }}
              animate={{ opacity: [0.25, 0.55, 0.3], scale: [0.85, 1.08, 0.96] }}
              transition={{ duration: 1.8, ease: "easeInOut" }}
            />

            <TsendBrandRevealIcon className="relative h-[84px] w-[84px]" />

            {/* Vara.js single-stroke handwriting target */}
            <div
              id="apk-handwriting-container"
              ref={containerRef}
              className="mt-4 h-[76px] w-[260px] max-w-full overflow-visible"
              aria-hidden="true"
            />
            <span className="sr-only">TSend</span>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mt-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.22em] text-muted-foreground"
            >
              Media Studio
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
