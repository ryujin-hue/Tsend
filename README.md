# Tsend

Web app Next.js + Prisma untuk menghantar gambar ke kumpulan/saluran Telegram **tanpa authentication**, di mana setiap pelayar pengguna mempunyai **ruang kerja (workspace) dan Telegram Bot Token sendiri yang diasingkan sepenuhnya**.

## Kredit & Repo Asal
- **Pemilik asal**: [ryujin-hue](https://github.com/ryujin-hue)
- **Berdasarkan repositori asal**: [ryujin-hue/TLSEND](https://github.com/ryujin-hue/TLSEND)

## Ciri-ciri Utama
- **Tanpa Authentication**: Terus buka papan pemuka tanpa skrin log masuk, kata laluan, atau JWT.
- **Bot Token Sendiri (Per-Browser)**: Setiap pengguna memasukkan Telegram Bot API Token (dan Telegram ID) mereka sendiri di halaman **Settings**. Token disimpan **hanya dalam `localStorage` pelayar pengguna tersebut** dan dihantar melalui header `x-telegram-bot-token` dalam memori sahaja — **tidak pernah** disimpan dalam pangkalan data atau dikongsi dengan pengguna lain.
- **Data Diasingkan Mengikut Pelayar (Per-Browser Workspace)**: Setiap pelayar menjana `workspaceId` tanpa nama (`localStorage`, dihantar melalui header `x-workspace-id`). **Groups**, **Images**, **Send History**, **Stats**, dan folder muat naik diasingkan sepenuhnya antara pengguna.
- **Upload & Gallery**: Muat naik gambar (JPEG, PNG, GIF, WEBP sehingga 10MB) dengan thumbnail automatik.
- **Pengurusan Group/Channel**: Tambah, uji sambungan (menggunakan bot token pengguna sendiri), dan aktif/nyahaktif kumpulan Telegram.
- **Send to Groups**: Hantar secara individu atau album dengan tetapan delay dan kapsyen menggunakan bot token pengguna sendiri.
- **History & Export**: Rekod penghantaran lengkap, retry untuk yang gagal (menggunakan bot token pengguna sendiri), dan eksport CSV mengikut workspace.

## Persediaan Tempatan
1. Salin `.env.example` ke `.env` dan isi `DATABASE_URL` PostgreSQL anda.
2. Jalankan:
   ```bash
   npm install
   npx prisma db push
   npm run dev
   ```
3. Buka `http://localhost:3000`, pergi ke **Settings**, dan masukkan **Bot API Token** anda sendiri.

> Nota: Pastikan pangkalan data anda disegerakkan dengan `prisma/schema.prisma` terkini melalui `npx prisma db push` (model `User` kini menggunakan `workspaceId` tanpa medan `password`, `botToken`, atau `telegramId`).
