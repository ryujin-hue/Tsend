/**
 * Lightweight, zero-dependency bridge helpers for Capacitor WebView.
 *
 * Keeps the root Next.js web bundle free of `@capacitor/*` dependencies
 * (which live exclusively inside `mobile/`) while supporting native Android APK
 * runtime detection and SplashScreen control.
 */

interface CapacitorSplashScreenPlugin {
  hide?: (options?: { fadeOutDuration?: number }) => Promise<void>;
  show?: (options?: Record<string, unknown>) => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    SplashScreen?: CapacitorSplashScreenPlugin;
  };
}

function getCapacitorGlobal(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** Returns `true` when running inside the native Capacitor Android/iOS APK shell. */
export function isNativeCapacitorPlatform(): boolean {
  try {
    return Boolean(getCapacitorGlobal()?.isNativePlatform?.());
  } catch {
    return false;
  }
}

/** Safely hides the native Capacitor SplashScreen once the web app is ready. */
export async function hideNativeSplashScreen(fadeOutDuration = 200): Promise<void> {
  if (!isNativeCapacitorPlatform()) return;
  try {
    const splash = getCapacitorGlobal()?.Plugins?.SplashScreen;
    if (typeof splash?.hide === "function") {
      await splash.hide({ fadeOutDuration });
    }
  } catch {
    // Never crash the web app if the native plugin is unavailable.
  }
}
