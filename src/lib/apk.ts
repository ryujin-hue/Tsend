"use client";

import { useEffect, useState } from "react";

const APK_PREVIEW_KEY = "tsend_android_apk_preview";
export const ANDROID_PLATFORM_ATTR = "data-platform";
export const ANDROID_PLATFORM_VALUE = "android";

/**
 * Checks whether the current session is running inside the Android APK shell
 * (Capacitor native, Android WebView, or Trusted Web Activity) or forced via
 * `?android=1` / `?apk=1` for previewing `android.css` in a desktop browser.
 * Regular websites and web PWAs intentionally return `false`.
 */
export function detectIsApk(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ua = navigator.userAgent || "";
    const isWebView = /; wv\)/i.test(ua);
    const isTwa = (document.referrer || "").startsWith("android-app://");
    const cap = (window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean };
    }).Capacitor;
    const isCapacitor = Boolean(cap?.isNativePlatform?.());

    const params = new URLSearchParams(window.location.search || "");
    const param = params.get("android") ?? params.get("apk");
    if (param === "0") {
      sessionStorage.removeItem(APK_PREVIEW_KEY);
      return false;
    }
    if (param === "1") {
      sessionStorage.setItem(APK_PREVIEW_KEY, "1");
      return true;
    }
    const isPreview = sessionStorage.getItem(APK_PREVIEW_KEY) === "1";

    return isWebView || isTwa || isCapacitor || isPreview;
  } catch {
    return false;
  }
}

export function isAndroidApkActive(): boolean {
  if (typeof document === "undefined") return false;
  return (
    document.documentElement.getAttribute(ANDROID_PLATFORM_ATTR) ===
      ANDROID_PLATFORM_VALUE || detectIsApk()
  );
}

/**
 * Returns `true` when Android APK mode (`android.css`) is active.
 * Always initializes to `false` during SSR/static export to avoid hydration mismatches.
 */
export function useIsApk(): boolean {
  const [isApk, setIsApk] = useState(false);

  useEffect(() => {
    const active = isAndroidApkActive();
    if (active) {
      document.documentElement.setAttribute(
        ANDROID_PLATFORM_ATTR,
        ANDROID_PLATFORM_VALUE
      );
    } else {
      document.documentElement.removeAttribute(ANDROID_PLATFORM_ATTR);
    }
    setIsApk(active);
  }, []);

  return isApk;
}

/**
 * Inline head script executed before first paint to set `data-platform="android"`
 * on `<html>` without FOUC — activating `android.css` exclusively for APK builds.
 */
export const APK_DETECTION_SCRIPT = `(function(){try{var u=navigator.userAgent||'';var w=/; wv\\)/i.test(u);var t=(document.referrer||'').indexOf('android-app://')===0;var c=Boolean(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());var q=new URLSearchParams(window.location.search||'');var p=q.get('android');if(p===null){p=q.get('apk');}if(p==='0'){sessionStorage.removeItem('${APK_PREVIEW_KEY}');}else if(p==='1'){sessionStorage.setItem('${APK_PREVIEW_KEY}','1');}var r=sessionStorage.getItem('${APK_PREVIEW_KEY}')==='1';if(w||t||c||r){document.documentElement.setAttribute('${ANDROID_PLATFORM_ATTR}','${ANDROID_PLATFORM_VALUE}');}}catch(e){}})();`;
