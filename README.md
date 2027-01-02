<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/tsend-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="public/brand/tsend-logo-light.svg" />
  <img alt="Tsend Logo" src="public/brand/tsend-logo-light.svg" width="96" />
</picture>

# Tsend — Telegram Media Studio

**Ruang kerja media Telegram moden untuk Web, PWA &amp; Android APK.**  
Import gambar, video &amp; arkib ZIP, susun mengikut folder, pratonton kapsyen/tera air, dan hantar terus ke Telegram Groups, Channels atau Forum Topics — **tanpa log masuk &amp; tanpa pangkalan data pusat.**

<p>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Capacitor-6_Android-119EFF?style=flat-square&logo=capacitor&logoColor=white" alt="Capacitor 6 Android" />
  <img src="https://img.shields.io/badge/Cloudflare_Pages-Ready-F38020?style=flat-square&logo=cloudflarepages&logoColor=white" alt="Cloudflare Pages" />
  <img src="https://img.shields.io/github/v/release/ryujin-hue/Tsend?label=APK&style=flat-square&color=10B981" alt="Latest APK Release" />
  <img src="https://img.shields.io/github/license/ryujin-hue/Tsend?style=flat-square&color=64748b" alt="MIT License" />
</p>

<p>
  <a href="https://tsend.pages.dev"><strong>🚀 Live Web / PWA</strong></a> ·
  <a href="https://github.com/ryujin-hue/Tsend/releases/latest"><strong>📦 Muat Turun APK</strong></a> ·
  <a href="#-pembangunan-tempatan"><strong>⚡ Setup Tempatan</strong></a> ·
  <a href="#-binaan-android-apk-mobile"><strong>🤖 Android APK</strong></a> ·
  <a href="https://github.com/ryujin-hue/Tsend/issues"><strong>🐛 Lapor Isu</strong></a>
</p>

</div>

---

## ✨ Mengapa Tsend?

Tsend direka sebagai **Media Studio** yang pantas, bersih dan mengutamakan privasi untuk penghantaran media pukal ke Telegram:

- **Zero Login &amp; Local-First** — Semua media disimpan dalam `IndexedDB`, manakala tetapan, group, sejarah dan Bot Token kekal dalam `localStorage` peranti anda.
- **Web, PWA &amp; Android APK Natif** — Satu kod sumber Next.js 15 yang dieksport ke Cloudflare Pages dan dibungkus sebagai APK Android (`com.ryujin.tsend`) dengan **in-place update** (data kekal selamat semasa kemas kini).
- **Handwriting Splash Screen (`Vara.js`)** — Skrin pembukaan animasi khusus APK/Standalone yang melukis **"TSend"** di bawah logo **Media-Send Prism** menggunakan aset &amp; fon lokal (`SatisfySL.json`, 0 kebergantungan rangkaian luar).
- **UI/UX Natif Automatik (`html.is-apk`)** — Pengesanan automatik WebView, TWA, Capacitor dan PWA Standalone (atau uji dengan `?apk=1`) untuk bar navigasi bawah tetap dengan **ikon SVG beranimasi dua peringkat**, tanpa menjejaskan paparan web desktop.
- **Aliran Kerja Linear &amp; Mod Cerah/Gelap** — `Muat Naik → Galeri → Studio ZIP → Hantar` dengan token semantik, sempadan tajam `1px`, tipografi `tabular-nums`, dan `prefers-reduced-motion`.
- **Tahan Had Kadar (HTTP 429)** — Pemantauan masa nyata dengan kiraan undur langsung berdasarkan `retry_after` daripada Telegram.

---

## 🧭 Aliran Kerja

```mermaid
flowchart LR
    A["1. Muat Naik / ZIP<br/>Gambar, Video & Arkib"] --> B["2. Galeri & Susun<br/>Folder, Kapsyen & Watermark"]
    B --> C["3. Hantar / Studio ZIP<br/>Album Chunking & Forum Topics"]
    C --> D{"Mod Platform"}
    D -->|"Web / PWA"| E["Pages Function Proxy<br/>x-telegram-bot-token"]
    D -->|"Android APK"| F["Panggilan Terus<br/>api.telegram.org"]
    E --> G["Telegram Groups<br/>Channels & Topics"]
    F --> G
```

---

## 🧩 Modul Utama

| Modul | Laluan | Keupayaan Utama |
| --- | --- | --- |
| **Papan Pemuka** | `/` | Senarai semak persediaan pantas (`01–03`), metrik KPI masa nyata, aktiviti terkini &amp; pelancar pantas. |
| **Muat Naik** | `/upload` | Dropzone drag-and-drop &amp; pemilih folder, semakan *magic bytes*, pemampatan automatik gambar besar (`> 10MB`), baris gilir beranimasi. |
| **Galeri** | `/gallery` | Grid `aspect-square` tanpa *layout shift*, penapis folder, pilihan pukal, lightbox gelap dengan editor kapsyen HTML &amp; **pratonton overlay tera air**. |
| **Studio ZIP** | `/zip-studio` | Ekstrak arkib ZIP dalam pelayar (`≤ 50MB`, `250` fail), **pokok folder boleh kembang/tutup**, cipta Forum Topic automatik/manual &amp; **Snake Arcade** boleh lipat semasa penghantaran. |
| **Hantar** | `/send` | Metrik pra-penerbangan, susunan album drag-and-drop, **pratonton pembahagian batch (album chunking)**, preset kapsyen (`{filename}`, `{index}`, `{date}`), tera air teks/logo &amp; kiraan undur **HTTP 429 `retry_after`**. |
| **Kumpulan** | `/groups` | Tambah manual atau kesan chat automatik (`getUpdates`), lencana kiraan Forum Topic, ujian sambungan &amp; suis aktif/nyahaktif. |
| **Sejarah** | `/history` | Ringkasan kejayaan, penapis status, bar kemajuan sebaris, batal tugasan aktif, **Cuba Semula** satu klik &amp; eksport CSV. |
| **Tetapan** | `/settings` | Pengurusan &amp; pengesahan Bot Token, tema (Cerah/Gelap/Sistem), sandaran JSON workspace *(tanpa Bot Token)*, pemasangan PWA &amp; pengurusan storan lokal. |
| **Arked** | `/arcade` | Permainan mini **Snake** &amp; **2048** dengan sokongan mod gelap penuh dan kawalan sentuh `44×44px`. |

---

## 📱 Binaan Android APK (`mobile/`)

Projek Capacitor Android diasingkan sepenuhnya dalam folder `mobile/` supaya tidak bertembung dengan penghalaan `src/app/` Next.js 15.

- **Muat turun keluaran terkini:** [GitHub Releases (`apk-v*`)](https://github.com/ryujin-hue/Tsend/releases/latest)
- **Application ID tetap:** `com.ryujin.tsend`
- **Auto-Versioning monotonik:** `mobile/version.properties` (`VERSION_CODE` meningkat `+1` &amp; patch `VERSION_NAME` automatik pada setiap keluaran CI)
- **Fixed Release Signing:** ditandatangani dengan keystore RSA 2048-bit melalui GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) untuk **in-place update** tanpa kehilangan data `IndexedDB` atau `localStorage`.
- **Native + Handwriting Splash Screen:** `@capacitor/splash-screen` (`#09090b`) → handoff tanpa kelipan kepada `ApkSplashScreen` (`Vara.js` melukis `"TSend"`).
- **Uji mod APK di pelayar:** tambahkan `?apk=1` pada URL (contoh: `https://tsend.pages.dev/?apk=1`), tambah `&splash=1` untuk main semula animasi splash, atau `?apk=0` untuk kembali ke mod web.

---

## 🔒 Seni Bina &amp; Privasi Data

```mermaid
flowchart TB
    subgraph Client["Web / PWA / Android APK (Peribadi & Terasing)"]
        IDB["IndexedDB<br/>Gambar, Video & Thumbnail"]
        LS["localStorage<br/>Bot Token, Groups, Topics,<br/>Preset Kapsyen & Sejarah"]
        UI["Next.js 15 Static Export (out/)"]
        UI <--> IDB
        UI <--> LS
    end

    subgraph Edge["Cloudflare Pages Function (Mod Web)"]
        FN["/api/telegram/[method]<br/>Header: x-telegram-bot-token"]
    end

    TG["Telegram Bot API"]

    UI -->|"Web: HTTPS + header"| FN
    FN --> TG
    UI -.->|"APK Natif: Terus"| TG
```

- **Tiada akaun &amp; tiada pangkalan data pusat:** data diasingkan sepenuhnya bagi setiap pelayar/peranti.
- **Keselamatan token:** Bot Token hanya disimpan dalam `localStorage` dan dihantar melalui header `x-telegram-bot-token` ke `functions/api/telegram/[method].ts` (mod web) atau terus ke `api.telegram.org` (mod APK natif). Tidak pernah diletakkan dalam kod sumber, URL atau fail sandaran JSON.
- **Sandaran mudah alih:** eksport/import tetapan, group, Forum Topic dan templat kapsyen melalui **Tetapan → Sandaran &amp; Pemulihan**.

---

## 🛠 Stack Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js 15 (App Router, `output: "export"`) |
| UI &amp; Styling | React 19, TypeScript 5, Tailwind CSS, Radix UI |
| Animasi | Framer Motion (`reducedMotion="user"`), Vara.js (lokal), SVG `useId()` masks/clipPaths |
| Ikon &amp; Notifikasi | Lucide React, Sonner |
| Mudah Alih (APK) | Capacitor 6 (`@capacitor/android`, `@capacitor/splash-screen`), Java 17 |
| Storan Lokal | IndexedDB (media), `localStorage` (tetapan &amp; log) |
| Hosting &amp; Edge Proxy | Cloudflare Pages + Pages Functions |
| CI/CD &amp; Ujian | GitHub Actions (`ci.yml`, `cloudflare-pages.yml`, `build-apk.yml`), Playwright |

---

## ⚡ Pembangunan Tempatan

### Keperluan
- **Node.js** 20+
- **npm**
- Telegram Bot Token daripada [@BotFather](https://t.me/BotFather)
- Bot perlu dijadikan **Admin** dalam group/channel sasaran *(dan kebenaran urus topik untuk Forum Topics)*

### Jalankan secara tempatan

```bash
git clone https://github.com/ryujin-hue/Tsend.git
cd Tsend
npm ci
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) (atau `http://localhost:3000/?apk=1` untuk pratonton mod APK).

---

## 📜 Skrip npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Jalankan server pembangunan |
| `npm run lint` | Jalankan ESLint (`next lint`) |
| `npm run build` | Bina eksport statik ke `out/` |
| `npm run build:cf` | Build sasaran Cloudflare Pages |
| `npm run start` | Hidangkan hasil build `out/` secara setempat |
| `npm run test:e2e` | Jalankan ujian Playwright E2E |
| `npm run test:e2e:ui` | Buka Playwright UI mode |

---

## ☁️ Deploy &amp; Automasi CI/CD

<details>
<summary><strong>Cloudflare Pages (GitHub Actions — Disyorkan)</strong></summary>

Workflow `.github/workflows/cloudflare-pages.yml` membina dan deploy ke `https://tsend.pages.dev` setiap kali push ke branch `main`.

Secrets diperlukan: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

</details>

<details>
<summary><strong>Android APK Release (GitHub Actions)</strong></summary>

Workflow `.github/workflows/build-apk.yml` menjalankan auto-increment `mobile/version.properties`, bina web, `npx cap sync android`, tandatangan APK dengan keystore tetap, commit bump `[skip ci]`, dan menerbitkan `Tsend-v${VERSION_NAME}.apk` di GitHub Releases.

Secrets diperlukan: `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.

</details>

<details>
<summary><strong>Wrangler CLI Manual</strong></summary>

```bash
npm ci
npm run build
npx wrangler pages deploy out --project-name tsend
```

</details>

---

## 📂 Struktur Projek

```text
Tsend/
├── .github/
│   ├── skills/apk-splash-screen/  # Standard seni bina APK & Splash Screen
│   └── workflows/                 # ci.yml, cloudflare-pages.yml, build-apk.yml
├── assets/logo/                   # Sumber aset logo SVG (Media-Send Prism)
├── docs/prompts/                  # Dokumentasi prompt kejuruteraan
├── functions/api/telegram/        # Proksi Telegram Bot API (Pages Functions)
├── mobile/                        # Projek Capacitor 6 Android terasing
│   ├── android/                   # Projek natif Gradle (auto-version + signing)
│   ├── assets/                    # Ikon & splash PNG/SVG
│   ├── capacitor.config.ts        # appId com.ryujin.tsend & SplashScreen
│   ├── package.json
│   └── version.properties         # Sumber tunggal VERSION_CODE & VERSION_NAME
├── public/
│   ├── brand/                     # Logo SVG (light/dark), ikon & watermark
│   ├── fonts/                     # vara.min.js & SatisfySL.json (offline)
│   ├── manifest.json              # PWA manifest
│   └── sw.js                      # Service worker (network-first brand & HTML)
├── src/
│   ├── app/(dashboard)/           # Papan pemuka, upload, gallery, zip-studio, send, groups, history, settings, arcade
│   ├── components/                # UI primitives, motion, ApkSplashScreen & ikon SVG beranimasi
│   └── lib/                       # Storan lokal, pengesanan APK, bridge Capacitor & Telegram client
└── tests/e2e/                     # Ujian Playwright (a11y, flows, responsive, theme)
```

---

## 📄 Lesen

Projek ini dilesenkan di bawah [Lesen MIT](LICENSE) — © 2026–2027 [ryujin-hue](https://github.com/ryujin-hue).

---

## 🙏 Kredit

- **Pemilik projek:** [ryujin-hue](https://github.com/ryujin-hue)
- **Rujukan asal:** [Kenza2233/MSDT](https://github.com/Kenza2233/MSDT)
- **Projek berkaitan:** [ryujin-hue/TLSEND](https://github.com/ryujin-hue/TLSEND)
- **Animasi tulisan tangan:** [akzhy/Vara](https://github.com/akzhy/Vara) &amp; [dzaky-pr/handwriting-animation](https://github.com/dzaky-pr/handwriting-animation)

---

<div align="center">
  <sub>Dibina untuk aliran kerja pengurusan &amp; penghantaran media Telegram yang pantas, kemas dan peribadi.</sub>
</div>
