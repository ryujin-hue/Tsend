---
name: apk-splash-screen
description: Standards and workflow for Tsend's isolated Capacitor Android APK builder in mobile/, native Splash Screen (@capacitor/splash-screen), monotonic auto-versioning, fixed release signing (in-place updates), and native APK Telegram API networking.
---

# Tsend Android APK & Native Splash Screen Skill

Use this skill whenever maintaining, updating, or troubleshooting the Android APK build pipeline for **Tsend** (`ryujin-hue/Tsend`).

## Reference Repositories
- **Capacitor Splash Screen Plugin (`@capacitor/splash-screen`):** https://github.com/ionic-team/capacitor-plugins.git (`splash-screen/`)
- **Agent Skill Structure Standard (`SKILL.md`):** https://github.com/heilcheng/awesome-agent-skills.git
- **Agent Skills Reference Directory:** https://github.com/gmh5225/awesome-skills.git

---

## 1. Isolated `mobile/` Architecture & Syncing from `../out`

All Capacitor and native Android files live strictly inside `mobile/` at the repository root. Never mix Gradle files, Android manifests, or `@capacitor/*` dependencies into the root Next.js project (`src/`, `functions/`, `public/`, root `package.json`).

> **Why `mobile/` instead of `app/`?** Next.js 15 App Router automatically prioritizes any root-level `app/` directory and **ignores `src/app/`** whenever both exist. Keeping Capacitor inside `mobile/` guarantees `npm run build` compiles the real `src/app/` routes cleanly for both Cloudflare Pages and Android APK builds.

```text
Tsend/
├── out/                            # Next.js static export (`output: "export"`)
├── src/
│   ├── lib/capacitor.ts            # Zero-dependency window.Capacitor bridge helper
│   ├── lib/telegram-client.ts      # Direct API routing when running as native APK
│   └── components/splash-screen-guard.tsx  # Calls SplashScreen.hide() safely
├── mobile/
│   ├── package.json                # Capacitor 6 (Java 17 compatible) + @capacitor/assets
│   ├── capacitor.config.ts         # appId, appName, webDir: "../out", SplashScreen config
│   ├── version.properties          # Single source of truth for VERSION_CODE & VERSION_NAME
│   ├── assets/
│   │   ├── icon.png                # Source app icon (1024×1024)
│   │   └── splash.png              # Source splash image (2732×2732)
│   └── android/                    # Native Gradle Android project
└── .github/
    ├── skills/apk-splash-screen/SKILL.md
    └── workflows/build-apk.yml     # CI/CD: bump version -> build -> sync -> sign -> release
```

### Sync Sequence
```bash
# 1. At repo root: produce static export in out/
npm ci && npm run build

# 2. Inside mobile/: install Capacitor deps & copy ../out into Android assets
cd mobile
npm ci
npx cap sync android
```

---

## 2. Native Splash Screen Standard (`@capacitor/splash-screen`)

Configuration lives in `mobile/capacitor.config.ts`:

```ts
plugins: {
  SplashScreen: {
    backgroundColor: "#09090b",
    splashFullScreen: true,
    splashImmersive: true,
    showSpinner: true,
    androidSpinnerStyle: "large",
    spinnerColor: "#3b82f6",
    launchAutoHide: false,
    androidScaleType: "CENTER_CROP",
  },
}
```

### Rules
1. Keep `launchAutoHide: false` so users never see a white flash or unhydrated layout on launch.
2. Hide the splash screen from the root React client component (`src/components/splash-screen-guard.tsx`) using `hideNativeSplashScreen()` inside `src/lib/capacitor.ts` — always guarded with `isNativeCapacitorPlatform()` and `try/catch`.
3. Include a safety fallback timer (`2500ms`) so the app can never stay stuck on the splash screen if `requestAnimationFrame` is throttled during cold start.
4. Keep Android launcher icons and splash drawables synced from `mobile/assets/icon.png` and `mobile/assets/splash.png` (via `npx capacitor-assets generate --android`).

---

## 3. Strict Auto-Versioning & Fixed Release Signing

In-place updates on Android (preserving user `IndexedDB` and `localStorage` data without uninstalling) depend on **three non-negotiable invariants**:

1. **Fixed Application ID:** `com.ryujin.tsend` MUST NEVER change in `mobile/capacitor.config.ts` or `mobile/android/app/build.gradle`.
2. **Monotonic `versionCode`:** Read dynamically from `mobile/version.properties` (`VERSION_CODE` as integer, `VERSION_NAME` as string). **Never hardcode** `versionCode` or `versionName` inside `mobile/android/app/build.gradle`. Every CI release increments `VERSION_CODE` by `+1` and bumps the patch segment of `VERSION_NAME`.
3. **Fixed Release Keystore:** `signingConfigs.release` reads exclusively from environment variables:
   - `KEYSTORE_FILE`
   - `KEYSTORE_PASSWORD`
   - `KEY_ALIAS`
   - `KEY_PASSWORD`
   Never commit `.jks`/`.keystore` files or passwords to git. CI decodes `ANDROID_KEYSTORE_BASE64` temporarily and deletes it in an `always()` step.

### Output Artifact Naming
Release builds produce `Tsend-v${versionName}.apk` (e.g. `Tsend-v1.0.1.apk`), published to GitHub Releases under tag `apk-v${versionName}`.

---

## 4. Native APK Networking Compatibility

When running inside the Capacitor Android WebView (`Capacitor.isNativePlatform() === true`), relative routes like `/api/telegram/[method]` do **not** exist (there is no Cloudflare Pages Function server inside the APK).

- **Native APK mode:** `src/lib/telegram-client.ts` checks `isNativeCapacitorPlatform()` and sends requests directly to `https://api.telegram.org/bot${token}/${method}`.
- **Web mode (Cloudflare Pages):** continues preferring the `/api/telegram/${method}` Pages Function proxy with `x-telegram-bot-token` header, falling back to the direct API only if the proxy is unavailable.
- **Service Worker:** `src/components/pwa-register.tsx` skips Service Worker registration in native APK mode so bundled WebView assets never get trapped behind stale PWA caches.
