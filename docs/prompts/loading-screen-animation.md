# MASTER PROMPT: Tsend Branded Loading Screen Animation (Web, PWA & Android APK)

**PERANAN:** Bertindak sebagai Jurutera Frontend Utama (Next.js 15 + React 19 + Framer Motion + Tailwind CSS) dan Jurutera UI/UX Animasi Mudah Alih (Capacitor Android).

**OBJEKTIF UTAMA:**
Bina pengalaman **Branded Loading Screen Animation** yang lancar, pantas dan premium untuk **Tsend** (`ryujin-hue/Tsend`) merentas **Web, PWA, dan APK Android (`com.ryujin.tsend`)** — tanpa sebarang *white flash*, *layout shift*, atau kelewatan buatan yang melambatkan pengguna.

---

## 1. Konteks Seni Bina Semasa Repositori
Gunakan struktur sedia ada — **jangan ubah** logik IndexedDB, `localStorage`, proksi `functions/api/telegram/[method].ts`, atau `mobile/version.properties`:

- **Root Layout:** `src/app/layout.tsx` (`ThemeProvider`, `SplashScreenGuard`, `PwaRegister`, `viewportFit: "cover"`)
- **Motion Primitives:** `src/components/motion-primitives.tsx` (`STUDIO_EASE`, `STUDIO_SPRING`, GPU-composited `transform`/`opacity`)
- **Capacitor Bridge:** `src/lib/capacitor.ts` (`isNativeCapacitorPlatform()`, `hideNativeSplashScreen()`)
- **Splash Guard Semasa:** `src/components/splash-screen-guard.tsx`
- **Route Loading Skeleton:** `src/app/(dashboard)/loading.tsx`
- **Design Tokens:** `src/app/globals.css` (canvas gelap `#09090b` / `hsl(220 26% 7%)`, primer cyan `hsl(196 94% 52%)` / `#38bdf8`)
- **Aset Logo Rasmi (Media-Send Prism):**
  - `public/brand/tsend-app-icon.svg`
  - `public/brand/tsend-logo-dark.svg`
  - `public/brand/tsend-logo-light.svg`
- **Konfigurasi Natif Android:** `mobile/capacitor.config.ts` (`launchAutoHide: false`, `backgroundColor: "#09090b"`)

---

## 2. Aliran Transisi Tanpa Sela (Native Splash → Animated Reveal → App)
Reka urutan boot tiga fasa supaya pengguna APK dan Web merasai satu animasi berterusan:

1. **Fasa 0 — Native Android Splash (`0ms`):**
   - `mobile/capacitor.config.ts` dan `mobile/android/app/src/main/res/values/styles.xml` mengekalkan latar belakang `#09090b` dan logo statik **Media-Send Prism** sejurus ikon ditekan.
2. **Fasa 1 — Handoff & Branded Loading Overlay (`src/components/app-loading-screen.tsx`):**
   - Sebaik sahaja React selesai hidrasi, panggil `hideNativeSplashScreen(0)` (supaya peralihan daripada splash natif ke overlay beranimasi berlaku tanpa kelipan / *double fade*).
   - Paparkan overlay penuh skrin (`fixed inset-0 z-[100]`) dengan latar selaras tema (`#09090b` untuk gelap, `#f4f6f8` untuk cerah — menggunakan token `bg-background`).
3. **Fasa 2 — Animasi Keluar (*Exit Choreography*) → Ruang Kerja:**
   - Apabila aplikasi bersedia (font & shell utama dipasang, tempoh minimum ringkas `450ms–650ms` untuk elak *flicker* pada peranti laju, dan *safety timeout* maksimum `1800ms`), animasikan keluar overlay menggunakan `AnimatePresence` (`opacity: 0`, `scale: 1.03`, `duration: 0.28s`, `STUDIO_EASE`).
   - Pastikan overlay hanya muncul **sekali setiap sesi tab** (`sessionStorage.setItem("tsend_boot_seen", "1")`) supaya navigasi antara halaman (`/upload`, `/gallery`, `/send`, dll.) kekal serta-merta.

---

## 3. Spesifikasi Visual & Koreografi Animasi
Gayakan mengikut identiti **Media Studio** Tsend (bukan spinner generik):

- **Teras Logo (Media-Send Prism):**
  - Paparkan logo `tsend-app-icon.svg` / inline SVG dengan animasi masuk halus (`scale: 0.88 → 1`, `opacity: 0 → 1`, `STUDIO_SPRING`).
  - Tambah **subtle cyan halo pulse** (satu lapisan blur lembut di belakang logo menggunakan `opacity` & `scale` sahaja — bukan `box-shadow` animation).
- **Wordmark & Tagline:**
  - Teks `Tsend` muncul sedikit terlewat (`delay: 120ms`, `y: 8 → 0`).
  - Sub-label monospace kecil: `MEDIA STUDIO` (`tracking-[0.18em]`, `text-muted-foreground`).
- **Bar Kemajuan Halus (*Indeterminate Shimmer Rail*):**
  - Jalur nipis (`h-[2px] w-40 rounded-full bg-muted overflow-hidden`) di bawah wordmark dengan kilatan cyan (`bg-primary`) bergerak menggunakan `transform: translate3d(...)` sahaja (GPU 60fps).
- **Sokongan Tema Light & Dark:**
  - Di **Dark Mode** (`#09090b`), gunakan `tsend-logo-dark.svg` / `tsend-app-icon.svg` dengan halo cyan lembut.
  - Di **Light Mode** (`#f4f6f8`), gunakan token semantik (`bg-background`, `text-foreground`) tanpa hardcode teks putih.
- **Disiplin `prefers-reduced-motion`:**
  - Hormati `<MotionConfig reducedMotion="user">` dan `@media (prefers-reduced-motion: reduce)`: gantikan animasi pulse/shimmer dengan fade statik ringkas (`<= 120ms`).

---

## 4. Disiplin Prestasi & Selamat untuk SSR / Static Export
- **Hanya properti GPU-composited:** `transform` dan `opacity` sahaja. Elakkan animasi `width`, `height`, `top`, `left`, `filter: blur(...)`, atau `box-shadow`.
- **Tiada Hydration Mismatch:** Pastikan paparan awal selamat untuk `output: "export"` (Next.js static HTML). Elakkan membaca `sessionStorage` atau `window` secara terus semasa render pertama; lakukan dalam `useEffect`.
- **Failback Keselamatan APK:** Kekalkan *safety timeout* (`<= 2500ms`) supaya splash natif atau overlay web **mustahil tersangkut** walaupun berlaku ralat runtime atau rangkaian perlahan.
- **Z-index & Aksesibiliti:** Gunakan `role="status"`, `aria-live="polite"`, `aria-label="Memuatkan Tsend"`, dan `pointer-events-none` sebaik sahaja fasa keluar bermula supaya pengguna boleh terus mengetik UI.
- **Jaga `tests/e2e/`:** Pastikan semua ujian Playwright (`a11y`, `navigation`, `responsive`, `theme`, `flows`) tidak terhalang oleh overlay — pertimbangkan durasi keluar yang cepat (`<= 650ms`) dan `pointer-events-none` semasa exit.

---

## 5. Penambahbaikan Tambahan (Pilihan)
- Tambah **micro-animation** pada `src/app/(dashboard)/loading.tsx` menggunakan token `.skeleton-shimmer` sedia ada dengan kontras yang lebih halus.
- Pilihan **ambient progress status text** (cth: `Menyediakan ruang kerja...` → `Menyambung storan lokal...`) tanpa menggunakan teks teknikal yang mengelirukan pengguna.
- Simpan suis pilihan dalam `/settings` (*"Animasi skrin muatan"*) jika mahu memberi kawalan kepada pengguna berkuasa.

---

## 6. Pengesahan & Syarat Siap
1. `npx tsc --noEmit` — lulus tanpa ralat.
2. `npm run build` — `12/12` halaman statik berjaya dieksport ke `out/` (tanpa melanggar laluan `src/app/`).
3. `cd mobile && npx cap sync android` — aset web & konfigurasi SplashScreen disegerakkan dengan bersih.
4. Uji kedua-dua mod: **Light Mode**, **Dark Mode**, **Mobile `390×844`** (`env(safe-area-inset-*)`), **Reduced Motion**, dan **Cold Start APK Android** (pastikan tiada *white flash* atau *double splash*).
5. Jangan ubah `mobile/version.properties` secara manual — biar workflow `.github/workflows/build-apk.yml` menaikkan `VERSION_CODE` secara automatik semasa `push` ke `main`.

---

## Output yang Dikehendaki
1. Cipta `src/components/app-loading-screen.tsx` dan integrasikan dengan `src/components/splash-screen-guard.tsx` serta `src/app/layout.tsx`.
2. Tambah utiliti keyframe GPU (jika perlu) di `src/app/globals.css`.
3. Kemas kini `src/app/(dashboard)/loading.tsx` supaya selaras dengan visual Media Studio.
4. Sahkan `tsc --noEmit`, `npm run build`, dan `npx cap sync android` lulus tanpa ralat.
