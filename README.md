# Tsend

Web app Next.js + Prisma untuk menghantar gambar ke kumpulan/saluran Telegram **tanpa authentication** — dan setiap pengguna menggunakan **Telegram Bot Token mereka sendiri**.

## Ciri-ciri Utama
- **Tanpa Authentication**: Terus buka papan pemuka tanpa skrin log masuk, kata laluan, atau JWT.
- **Bot Token Sendiri (Per-Browser)**: Setiap pengguna memasukkan Telegram Bot API Token (dan Telegram ID) mereka sendiri di halaman **Settings**. Token disimpan **hanya dalam `localStorage` pelayar pengguna tersebut** — **tidak pernah** disimpan dalam pangkalan data pelayan atau dikongsi dengan pengguna lain.
- **Upload & Gallery**: Muat naik gambar (JPEG, PNG, GIF, WEBP sehingga 10MB) dengan thumbnail automatik.
- **Pengurusan Group/Channel**: Tambah, uji sambungan (menggunakan bot token pengguna sendiri), dan aktif/nyahaktif kumpulan Telegram.
- **Send to Groups**: Hantar secara individu atau album dengan tetapan delay dan kapsyen menggunakan bot token pengguna sendiri (dihantar melalui header `x-telegram-bot-token` dalam memori sahaja).
- **History & Export**: Rekod penghantaran lengkap, retry untuk yang gagal (menggunakan bot token pengguna sendiri), dan eksport CSV.

## Persediaan Tempatan
1. Salin `.env.example` ke `.env` dan isi `DATABASE_URL` PostgreSQL anda.
2. Jalankan:
   ```bash
   npm install
   npx prisma db push
   npm run dev
   ```
3. Buka `http://localhost:3000`, pergi ke **Settings**, dan masukkan **Bot API Token** anda sendiri.
