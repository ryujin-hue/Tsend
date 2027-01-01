"use client";

import { useEffect, useState } from "react";

const APK_PREVIEW_KEY = "tsend_apk_preview";

/**
 * Checks whether the current session is running inside an Android APK shell
 * (WebView, Trusted Web Activity, Capacitor native, or standalone PWA) or
 * forced via `?apk=1` for desktop testing.
 */
export function detectIsApk(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ua = navigator.userAgent || "";
    const isWebView = /; wv\)/i.test(ua);
    const isTwa = (document.referrer || "").startsWith("android-app://");
    const isStandalone =
      (window.matchMedia &&
        window.matchMedia("(display-mode: standalone)").matches) ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const cap = (window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean };
    }).Capacitor;
    const isCapacitor = Boolean(cap?.isNativePlatform?.());

    const params = new URLSearchParams(window.location.search || "");
    const param = params.get("apk");
    if (param === "0") {
      sessionStorage.removeItem(APK_PREVIEW_KEY);
      return false;
    }
    if (param === "1") {
      sessionStorage.setItem(APK_PREVIEW_KEY, "1");
      return true;
    }
    const isPreview = sessionStorage.getItem(APK_PREVIEW_KEY) === "1";

    return isWebView || isTwa || isStandalone || isCapacitor || isPreview;
  } catch {
    return false;
  }
}

/**
 * Returns `true` when `is-apk` mode is active.
 * Always initializes to `false` during SSR/static export to avoid hydration mismatches.
 */
export function useIsApk(): boolean {
  const [isApk, setIsApk] = useState(false);

  useEffect(() => {
    const active =
      document.documentElement.classList.contains("is-apk") || detectIsApk();
    if (active) {
      document.documentElement.classList.add("is-apk");
    }
    setIsApk(active);
  }, []);

  return isApk;
}

/**
 * Inline head script executed before first paint to set `html.is-apk` without FOUC.
 */
export const APK_DETECTION_SCRIPT = `(function(){try{var u=navigator.userAgent||'';var w=/; wv\\)/i.test(u);var t=(document.referrer||'').indexOf('android-app://')===0;var s=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;var c=Boolean(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());var q=new URLSearchParams(window.location.search||'');var p=q.get('apk');if(p==='0'){sessionStorage.removeItem('${APK_PREVIEW_KEY}');}else if(p==='1'){sessionStorage.setItem('${APK_PREVIEW_KEY}','1');}var r=sessionStorage.getItem('${APK_PREVIEW_KEY}')==='1';if(w||t||s||c||r){document.documentElement.classList.add('is-apk');}}catch(e){}})();`;
