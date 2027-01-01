"use client";

import { useEffect } from "react";
import { hideNativeSplashScreen, isNativeCapacitorPlatform } from "@/lib/capacitor";

/**
 * Dismisses the native Capacitor SplashScreen once the root React shell
 * has mounted and painted its first frame. Safe no-op in regular browsers.
 */
export default function SplashScreenGuard() {
  useEffect(() => {
    if (!isNativeCapacitorPlatform()) return;

    let cancelled = false;
    const hide = () => {
      if (!cancelled) void hideNativeSplashScreen(220);
    };

    // Wait one animation frame so the initial UI is painted before fading out.
    const rafId = window.requestAnimationFrame(() => {
      window.setTimeout(hide, 50);
    });

    // Safety fallback in case requestAnimationFrame is throttled during cold start.
    const fallbackId = window.setTimeout(hide, 2500);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackId);
    };
  }, []);

  return null;
}
