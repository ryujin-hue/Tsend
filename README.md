# Telegram Bulk Sender (No Auth)

Web app Next.js + Prisma untuk mengurus dan menghantar gambar ke kumpulan/saluran Telegram tanpa sistem log masuk / pengesahan (authentication).

## Ciri-ciri Utama
- **Tanpa Authentication**: Terus akses papan pemuka tanpa skrin log masuk, kata laluan, atau JWT. Profil global lalai (`APP_USER_ID = 1`) dijana secara automatik melalui `/api/init`.
- **Upload & Gallery**: Muat naik gambar (JPEG, PNG, GIF, WEBP sehingga 10MB) dengan thumbnail automatik.
- **Pengurusan Group/Channel**: Tambah, uji, dan aktif/nyahaktif kumpulan Telegram.
- **Send to Groups**: Hantar secara individu atau album dengan tetapan delay dan kapsyen.
- **History & Export**: Rekod penghantaran lengkap, retry untuk yang gagal, dan eksport CSV.
- **Settings**: Simpan Telegram Bot API Token dan Telegram ID terus di halaman Settings.

## Persediaan Tempatan
1. Salin `.env.example` ke `.env` dan isi `DATABASE_URL` PostgreSQL anda.
2. Jalankan:
   ```bash
   npm install
   npx prisma db push
   npm run dev
   ```
3. Buka `http://localhost:3000` dan tetapkan **Bot API Token** di menu **Settings**.

> Nota: Pastikan **Bot API Token** anda tidak dikongsi secara umum. Aplikasi ini tidak mempunyai pengesahan pengguna, jadi elakkan mendedahkannya secara awam tanpa kawalan rangkaian/persekitaran anda sendiri.
