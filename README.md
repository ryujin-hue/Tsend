# Tsend

Aplikasi web Next.js yang sedia untuk di-*deploy* terus ke **Cloudflare Pages** bagi menghantar gambar dan album ke kumpulan/saluran Telegram — **tanpa authentication**, **tanpa pangkalan data**, dan setiap pengguna menggunakan **Telegram Bot Token serta storan pelayar mereka sendiri**.

## Kredit & Repo Asal
- **Pemilik asal**: [ryujin-hue](https://github.com/ryujin-hue)
- **Berdasarkan repositori asal**: [ryujin-hue/TLSEND](https://github.com/ryujin-hue/TLSEND)

## Ciri-ciri Utama
- **Cloudflare Pages Ready**: Dieksport secara statik ke `out/` bersama **Cloudflare Pages Function** (`functions/api/telegram/[method].ts`) sebagai proksi selamat untuk API Telegram.
- **Tanpa Authentication**: Terus buka dan guna — tiada skrin log masuk, kata laluan, atau JWT.
- **Bot Token Sendiri (Per-Browser)**: Setiap pengguna memasukkan Telegram Bot API Token mereka sendiri di **Settings**. Token disimpan dalam `localStorage` pelayar masing-masing sahaja dan dihantar melalui header `x-telegram-bot-token` (tidak pernah disimpan/log di pelayan).
- **Data Diasingkan Sepenuhnya (IndexedDB + localStorage)**:
  - **Gambar & thumbnail** (dijana dalam pelayar) disimpan dalam **IndexedDB**.
  - **Groups**, **Send History**, **Settings**, dan **Bot Token** disimpan dalam **`localStorage`**.
  - Setiap pelayar pengguna diasingkan sepenuhnya daripada pengguna lain.
- **UI/UX Moden & Responsif**: Reka bentuk cerah & kemas diinspirasikan oleh Telegram, senarai semak persediaan pantas, pratonton modal, penjejakan kemajuan secara langsung, mod album (2–10 gambar), cuba semula bagi yang gagal, dan eksport CSV.

## Cara Deploy ke Cloudflare Pages
1. Log masuk ke **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Pilih repositori **`ryujin-hue/Tsend`** (branch `main`).
3. Tetapkan konfigurasi binaan:
   - **Framework preset**: `Next.js (Static HTML Export)` (atau `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `out`
   - **Environment variables**: **Tidak diperlukan** (tiada `DATABASE_URL` atau rahsia pelayan!)
4. Klik **Save and Deploy**.

Cloudflare Pages akan mengaktifkan fungsi proksi `functions/api/telegram/[method].ts` secara automatik bersama folder `out/`.

### Deploy melalui Wrangler CLI (pilihan)
```bash
npm install
npm run build
npx wrangler pages deploy out --project-name tsend
```

## Pembangunan Tempatan
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`, pergi ke **Settings**, dan masukkan **Bot API Token** anda sendiri (dapatkan daripada `@BotFather`). Apabila dijalankan tanpa Cloudflare Pages Functions, aplikasi akan memanggil Telegram Bot API secara terus melalui CORS.
