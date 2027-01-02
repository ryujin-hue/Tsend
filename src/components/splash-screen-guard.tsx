"use client";

import { useEffect } from "react";
import { hideNativeSplashScreen, isNativeCapacitorPlatform } from "@/lib/capacitor";

/**
 * Dismisses the native Capacitor SplashScreen once the root React shell
 * has mounted. When `ApkSplashScreen` is about to run its handwriting reveal,
 * it handles the instant handoff (`hideNativeSplashScreen(0)`) instead.
 */
export default function SplashScreenGuard() {
  useEffect(() => {
    if (!isNativeCapacitorPlatform()) return;

    // Let ApkSplashScreen perform the zero-flash handoff on first session launch.
    const isApkHandOff =
      document.documentElement.getAttribute("data-platform") === "android" &&
      sessionStorage.getItem("apk_splash_shown") !== "1" &&
      !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    if (isApkHandOff) {
      // Absolute failsafe if ApkSplashScreen never fires hide.
      const guardId = window.setTimeout(() => {
        void hideNativeSplashScreen(120);
      }, 2800);
      return () => window.clearTimeout(guardId);
    }

    let cancelled = false;
    const hide = () => {
      if (!cancelled) void hideNativeSplashScreen(220);
    };

    const rafId = window.requestAnimationFrame(() => {
      window.setTimeout(hide, 50);
    });
    const fallbackId = window.setTimeout(hide, 2500);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackId);
    };
  }, []);

  return null;
}
