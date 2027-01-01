"use client";

import { useEffect } from "react";
import { isNativeCapacitorPlatform } from "@/lib/capacitor";

export default function PwaRegister() {
  useEffect(() => {
    // Native Capacitor APKs bundle web assets directly and receive in-place APK updates.
    if (isNativeCapacitorPlatform() || !("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;

    const register = async () => {
      try {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        void registration.update();
      } catch (error) {
        console.warn("Tsend service worker registration failed:", error);
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden) void registration?.update();
    };

    void register();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
