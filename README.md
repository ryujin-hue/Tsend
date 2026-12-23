# Tsend

<p align="center">
  <img src="public/brand/tsend-logo-light.svg" alt="Tsend" width="220" />
</p>

<p align="center">
  **Telegram media workspace** — urus gambar, folder, album dan arkib ZIP, kemudian hantar terus ke Telegram Groups atau Forum Topics.
</p>

<p align="center">
  <a href="https://tsend.pages.dev">Live App</a> ·
  <a href="https://github.com/ryujin-hue/Tsend">GitHub Repository</a>
</p>

---

## Gambaran keseluruhan

Tsend ialah aplikasi web berasaskan **Next.js 15, React 19 dan TypeScript** untuk mengurus serta menghantar media ke Telegram. Aplikasi menggunakan Telegram Bot API melalui Cloudflare Pages Function sebagai proksi, manakala data kerja pengguna disimpan secara setempat dalam pelayar.

- **Live:** https://tsend.pages.dev
- **Deploy target:** Cloudflare Pages
- **Branch produksi:** `main`

## Ciri utama

### Penghantaran Telegram
- Hantar imej dan video MP4 ke Telegram Group atau Channel yang telah didaftarkan.
- Pilih destinasi **Forum Topic bagi setiap group** sebelum penghantaran.
- Hantar sebagai album dengan saiz album yang boleh dikonfigurasi.
- Tetapkan caption, gunakan preset caption dan pemboleh ubah nama fail/nombor.
- Paparan kemajuan penghantaran, log status dan percubaan semula untuk penghantaran yang gagal.
- Pengendalian kadar had Telegram (HTTP 429) dengan menunggu berdasarkan maklumat `retry_after`.

### Gallery dan pengurusan folder
- Import banyak imej atau keseluruhan folder melalui pemilih folder pelayar yang disokong.
- Kekalkan laluan folder untuk penapisan dan pemilihan kandungan.
- Pratonton, carian, susunan, kemas kini caption dan pemadaman imej.
- Pilihan tera air teks atau logo pada salinan imej semasa penghantaran.

### ZIP Studio
- Muat naik dan ekstrak arkib ZIP dalam pelayar.
- Semak fail dan struktur folder yang diekstrak sebelum menghantar.
- Pilih Telegram group dan Forum Topic sasaran.
- Cipta Forum Topic baharu melalui bot (bot perlu mempunyai kebenaran pentadbir dan Forum Topics perlu diaktifkan).
- Pilihan automatik untuk mencipta/menggunakan Topic berdasarkan nama folder dalam arkib.
- Hantar fail yang disokong terus ke Topic yang dipilih.
- Mini game **Snake Arcade** tersedia dalam ZIP Studio ketika proses berjalan.

### Tetapan dan pengalaman aplikasi
- Simpan Telegram Bot Token milik pengguna sendiri pada pelayar.
- Semak sambungan bot dan konfigurasi penghantaran.
- Eksport dan import sandaran workspace.
- Sokongan Progressive Web App (PWA) dan service worker.
- Antara muka responsif untuk telefon dan desktop.

## Teknologi

| Bahagian | Teknologi |
| --- | --- |
| Framework | Next.js 15 (App Router) |
| UI | React 19, TypeScript, Tailwind CSS |
| Komponen | Radix UI, komponen UI projek |
| Animasi | Framer Motion |
| Notifikasi | Sonner |
| Hosting | Cloudflare Pages |
| API proxy | Cloudflare Pages Functions |
| Integrasi | Telegram Bot API |
| Storan imej | IndexedDB |
| Storan tetapan | localStorage |

## Seni bina dan privasi data

Tsend tidak memerlukan akaun aplikasi, pangkalan data pusat atau kata laluan pengguna.

- **Bot Token:** disimpan dalam `localStorage` pada pelayar pengguna. Token dihantar kepada Pages Function melalui header `x-telegram-bot-token` untuk membuat panggilan Telegram; jangan kongsi token dengan orang lain.
- **Imej dan thumbnail:** disimpan dalam IndexedDB pada peranti/pelayar pengguna.
- **Group, sejarah penghantaran, tetapan, Topic dan preset caption:** disimpan secara setempat dalam `localStorage`.
- **Pengasingan:** data setempat tidak disegerakkan secara automatik antara peranti atau pelayar.
- **Sandaran:** gunakan fungsi eksport workspace dalam Settings untuk menyimpan data konfigurasi yang disokong. Import sandaran pada pelayar lain jika perlu.

Cloudflare Pages Function di `functions/api/telegram/[method].ts` bertindak sebagai proksi kepada Telegram Bot API, termasuk `sendPhoto`, `sendVideo`, `sendDocument` dan `sendMediaGroup`. Elakkan meletakkan Bot Token dalam kod sumber, URL, screenshot awam atau log.

## Keperluan

- Node.js 20 atau lebih baharu
- npm
- Telegram Bot Token daripada [@BotFather](https://t.me/BotFather)
- Telegram group/channel yang bot telah ditambah dan diberi kebenaran berkaitan
- Untuk mencipta Forum Topic: group mesti menggunakan fungsi Forum dan bot perlu mempunyai kebenaran pentadbir yang diperlukan

## Pembangunan tempatan

Clone repositori dan pasang dependencies:

```bash
git clone https://github.com/ryujin-hue/Tsend.git
cd Tsend
npm ci
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

Masukkan Bot Token sendiri melalui halaman **Settings**. Dalam persekitaran tempatan tanpa Cloudflare Pages Functions, klien boleh cuba memanggil Telegram Bot API secara terus; tingkah laku rangkaian/CORS bergantung pada persekitaran dan pelayar.

### Build

```bash
npm run build
```

Build statik dijana ke direktori `out/`.

## Deploy ke Cloudflare Pages

### Pilihan A — GitHub Actions (disyorkan untuk repositori ini)

Workflow `.github/workflows/cloudflare-pages.yml` akan membina dan deploy apabila perubahan ditolak ke branch `main`, atau apabila workflow dijalankan secara manual.

Tetapkan GitHub Actions repository secrets berikut:

| Secret | Kegunaan |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token Cloudflare yang mempunyai kebenaran deploy Pages |
| `CLOUDFLARE_ACCOUNT_ID` | ID akaun Cloudflare |

Workflow menjalankan:

1. Checkout kod.
2. Setup Node.js 20.
3. Pasang dependencies menggunakan `npm ci`.
4. Jalankan `npm run build`.
5. Sahkan direktori `out/` dan `out/index.html`.
6. Deploy ke projek Cloudflare Pages `tsend`.

### Pilihan B — Cloudflare Pages melalui Git

Jika menghubungkan repositori terus dari Cloudflare Dashboard, gunakan tetapan berikut:

- **Repository:** `ryujin-hue/Tsend`
- **Production branch:** `main`
- **Build command:** `npm run build`
- **Build output directory:** `out`
- **Node.js:** 20

Pastikan Pages Functions daripada direktori `functions/` turut disertakan dalam deployment. Jangan deploy folder `out/` sahaja jika kaedah deployment anda tidak menyertakan Pages Functions.

### Pilihan C — Wrangler CLI

```bash
npm ci
npm run build
npx wrangler pages deploy out --project-name tsend
```

Wrangler perlu diautentikasi dengan akaun Cloudflare yang mempunyai akses kepada projek Pages tersebut.

## Struktur projek

```text
Tsend/
├── .github/workflows/       # CI dan deployment Cloudflare Pages
├── assets/logo/             # Sumber aset logo
├── functions/api/telegram/  # Proksi Telegram Bot API
├── public/
│   ├── brand/               # Logo, ikon dan watermark
│   ├── manifest.json        # PWA manifest
│   └── sw.js                # Service worker
├── src/
│   ├── app/                 # Next.js App Router
│   │   └── (dashboard)/
│   │       ├── arcade/      # Snake Arcade
│   │       ├── gallery/     # Galeri media
│   │       ├── groups/      # Pengurusan destinasi
│   │       ├── history/     # Sejarah penghantaran
│   │       ├── send/        # Penghantaran media
│   │       ├── settings/    # Tetapan dan sandaran
│   │       ├── upload/      # Import media
│   │       └── zip-studio/  # Ekstrak ZIP dan hantar ke Topic
│   ├── components/          # Komponen UI
│   └── lib/                 # Storan, ZIP reader dan Telegram client
├── next.config.mjs
├── package.json
└── wrangler.toml
```

## Skrip npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Jalankan development server |
| `npm run build` | Bina aplikasi untuk deployment |
| `npm run build:cf` | Build sasaran Cloudflare |
| `npm run start` | Hidangkan hasil build statik secara setempat |
| `npm run lint` | Jalankan lint script yang ditetapkan dalam package.json |

## Kredit

- **Project owner:** [ryujin-hue](https://github.com/ryujin-hue)
- **Repository asal / rujukan:** [Kenza2233/MSDT](https://github.com/Kenza2233/MSDT)
- **Related project reference:** [ryujin-hue/TLSEND](https://github.com/ryujin-hue/TLSEND)

---

<p align="center">
  Dibina untuk memudahkan pengurusan dan penghantaran media Telegram.
</p>
