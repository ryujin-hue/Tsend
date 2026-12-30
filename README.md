<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/tsend-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="public/brand/tsend-logo-light.svg" />
  <img alt="Tsend Logo" src="public/brand/tsend-logo-light.svg" width="96" />
</picture>

# Tsend — Telegram Media Studio

**Ruang kerja media Telegram moden dalam pelayar anda.**  
Import gambar, video &amp; arkib ZIP, susun mengikut folder, pratonton kapsyen/tera air, dan hantar terus ke Telegram Groups, Channels atau Forum Topics — **tanpa log masuk &amp; tanpa pangkalan data pusat.**

<p>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Cloudflare_Pages-Ready-F38020?style=flat-square&logo=cloudflarepages&logoColor=white" alt="Cloudflare Pages" />
  <img src="https://img.shields.io/badge/Storage-Local_First-10B981?style=flat-square" alt="Local First" />
</p>

<p>
  <a href="https://tsend.pages.dev"><strong>🚀 Live App</strong></a> ·
  <a href="#-pembangunan-tempatan"><strong>⚡ Setup Tempatan</strong></a> ·
  <a href="#-deploy-ke-cloudflare-pages"><strong>☁️ Deploy</strong></a> ·
  <a href="https://github.com/ryujin-hue/Tsend/issues"><strong>🐛 Lapor Isu</strong></a>
</p>

</div>

---

## ✨ Mengapa Tsend?

Tsend direka sebagai **Media Studio** yang pantas, bersih dan mengutamakan privasi untuk penghantaran media pukal ke Telegram:

- **Zero Login &amp; Local-First** — Semua media disimpan dalam `IndexedDB`, manakala tetapan, group, sejarah dan Bot Token kekal dalam `localStorage` pelayar anda.
- **Aliran Kerja Linear** — `Muat Naik → Galeri → Studio ZIP → Hantar` dengan UI responsif penuh untuk desktop, tablet dan mudah alih (PWA).
- **Mod Cerah &amp; Gelap Sebenar** — Token reka bentuk semantik dengan sempadan tajam `1px`, tipografi `tabular-nums`, dan animasi GPU-composited (`prefers-reduced-motion`).
- **Tahan Had Kadar (HTTP 429)** — Pemantauan masa nyata dengan kiraan undur langsung berdasarkan `retry_after` daripada Telegram.

---

## 🧭 Aliran Kerja

```mermaid
flowchart LR
    A["1. Muat Naik / ZIP<br/>Gambar, Video & Arkib"] --> B["2. Galeri & Susun<br/>Folder, Kapsyen & Watermark"]
    B --> C["3. Hantar / Studio ZIP<br/>Album Chunking & Forum Topics"]
    C --> D["Proxy Pages Function<br/>x-telegram-bot-token"]
    D --> E["Telegram Groups<br/>Channels & Topics"]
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

## 🔒 Seni Bina &amp; Privasi Data

```mermaid
flowchart TB
    subgraph Browser["Pelayar Pengguna (Peribadi & Terasing)"]
        IDB["IndexedDB<br/>Gambar, Video & Thumbnail"]
        LS["localStorage<br/>Bot Token, Groups, Topics,<br/>Preset Kapsyen & Sejarah"]
        UI["Next.js 15 Static Export (out/)"]
        UI <--> IDB
        UI <--> LS
    end

    subgraph Edge["Cloudflare Pages Function"]
        FN["/api/telegram/[method]<br/>Header: x-telegram-bot-token"]
    end

    TG["Telegram Bot API"]

    UI -->|"HTTPS + header"| FN
    FN --> TG
```

- **Tiada akaun &amp; tiada pangkalan data pusat:** data diasingkan sepenuhnya bagi setiap pelayar/peranti.
- **Keselamatan token:** Bot Token hanya disimpan dalam `localStorage` dan dihantar melalui header `x-telegram-bot-token` ke `functions/api/telegram/[method].ts` — tidak pernah diletakkan dalam kod sumber, URL atau fail sandaran JSON.
- **Sandaran mudah alih:** eksport/import tetapan, group, Forum Topic dan templat kapsyen melalui **Tetapan → Sandaran &amp; Pemulihan**.

---

## 🛠 Stack Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js 15 (App Router, `output: "export"`) |
| UI &amp; Styling | React 19, TypeScript 5, Tailwind CSS, Radix UI |
| Animasi | Framer Motion (`MotionConfig reducedMotion="user"`) |
| Ikon &amp; Notifikasi | Lucide React, Sonner |
| Storan Lokal | IndexedDB (media), `localStorage` (tetapan &amp; log) |
| Hosting &amp; Edge Proxy | Cloudflare Pages + Pages Functions |
| Ujian E2E | Playwright (Chromium) |

---

## ⚡ Pembangunan Tempatan

### Keperluan
- **Node.js** 20 atau lebih baharu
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

Buka [http://localhost:3000](http://localhost:3000), kemudian pergi ke halaman **Tetapan** untuk memasukkan Bot Token anda.

> Dalam persekitaran pembangunan tanpa Cloudflare Pages Functions, klien boleh cuba memanggil Telegram Bot API secara terus (tertakluk pada rangkaian/CORS pelayar).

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

## ☁️ Deploy ke Cloudflare Pages

<details>
<summary><strong>Pilihan A — GitHub Actions (Disyorkan)</strong></summary>

Workflow `.github/workflows/cloudflare-pages.yml` membina dan deploy secara automatik setiap kali push ke branch `main`.

Tetapkan repository secrets:

| Secret | Kegunaan |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token Cloudflare dengan akses deploy Pages |
| `CLOUDFLARE_ACCOUNT_ID` | ID akaun Cloudflare |

</details>

<details>
<summary><strong>Pilihan B — Sambungan Git terus di Cloudflare Dashboard</strong></summary>

- **Repository:** `ryujin-hue/Tsend`
- **Production branch:** `main`
- **Build command:** `npm run build`
- **Output directory:** `out`
- **Node.js:** `20`

Pastikan direktori `functions/` turut disertakan supaya proksi `/api/telegram/[method]` aktif.

</details>

<details>
<summary><strong>Pilihan C — Wrangler CLI</strong></summary>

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
├── .github/workflows/       # CI & deployment Cloudflare Pages
├── assets/logo/             # Sumber aset logo
├── functions/api/telegram/  # Proksi Telegram Bot API (Pages Functions)
├── public/
│   ├── brand/               # Logo SVG (light/dark), ikon & watermark
│   ├── manifest.json        # PWA manifest
│   └── sw.js                # Service worker
├── src/
│   ├── app/(dashboard)/
│   │   ├── arcade/          # Snake & 2048
│   │   ├── gallery/         # Pustaka media & penapis folder
│   │   ├── groups/          # Pengurusan group, channel & topic
│   │   ├── history/         # Rekod penghantaran & retry
│   │   ├── send/            # Publisher, album chunking & HTTP 429 countdown
│   │   ├── settings/        # Bot Token, tema, sandaran JSON & PWA
│   │   ├── upload/          # Import media & validasi magic-byte
│   │   └── zip-studio/      # Ekstrak ZIP, pokok folder & Forum Topics
│   ├── components/          # UI primitives, motion primitives & lightbox
│   └── lib/                 # Storan lokal, ZIP reader & Telegram client
├── tests/e2e/               # Ujian Playwright (a11y, flows, responsive, theme)
├── next.config.mjs
├── package.json
└── wrangler.toml
```

---

## 🙏 Kredit

- **Pemilik projek:** [ryujin-hue](https://github.com/ryujin-hue)
- **Rujukan asal:** [Kenza2233/MSDT](https://github.com/Kenza2233/MSDT)
- **Projek berkaitan:** [ryujin-hue/TLSEND](https://github.com/ryujin-hue/TLSEND)

---

<div align="center">
  <sub>Dibina untuk aliran kerja pengurusan &amp; penghantaran media Telegram yang pantas, kemas dan peribadi.</sub>
</div>
