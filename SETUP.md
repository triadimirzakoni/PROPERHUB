# PROPER Hub 2027: Panduan Setup

## 1. Yang perlu disiapkan
- Node.js versi 20 atau lebih baru (unduh dari nodejs.org, pilih LTS)
- 5 API key (lihat langkah 3)

## 2. Pasang dan jalankan
1. Buka folder proyek ini di terminal.
2. Jalankan `npm install`
3. Salin `.env.example` menjadi `.env` (Windows: `copy .env.example .env`)
4. Isi `.env` (langkah 3), lalu jalankan `npm start`
5. Buka http://localhost:3000. Di terminal harus muncul "API key terbaca: 5".

## 3. Isi file .env
- `PROVIDER`: `gemini` (default) atau `anthropic`
- `API_KEY_1` sampai `API_KEY_5`: tempel key satu per baris. Boleh kurang dari 5.
- `ADMIN_EMAIL` (opsional): email yang otomatis jadi admin saat mendaftar. Tanpa ini, akun pertama yang mendaftar jadi admin.
- `ALLOW_SIGNUP`: isi `false` untuk menutup pendaftaran setelah semua anggota tim punya akun
- `NODE_ENV`: isi `production` saat dipasang di HTTPS
- `MODELS_HI` dan `MODELS_LO`: urutan model. Biarkan default kecuali kamu mau mengubah.

### Soal limit Gemini free tier (penting)
- Limit dihitung per project Google, bukan per API key. Lima key dari satu project berbagi satu jatah yang sama, jadi rolling-nya percuma. Di aistudio.google.com/apikey pilih "Create API key in new project" untuk tiap key.
- Kuota juga dihitung per model, jadi tiap project punya jatah terpisah untuk setiap model. Server ini memutar kombinasi (key x model).
- Angka terbaru yang kutemukan (Oktober 2026, bisa berubah): gemini-3.5-flash-lite dan gemini-3.1-flash-lite sekitar 500 permintaan per hari per project, 10-15 per menit. gemini-3.8-flash hanya sekitar 20 per hari dan 5 per menit. Google sudah tidak menerbitkan tabel limit per model, jadi cek angka pastinya di aistudio.google.com/rate-limit.
- Jatah harian reset tengah malam waktu Pasifik, kira-kira pukul 15.00 WIB.
- Pembagian tugas: Brainstorm Inovasi dan Ecoinovasi mencoba 3.8-flash dulu (kualitas terbaik), lalu turun ke flash-lite saat jatahnya habis. Tugas lain (Smart Review, Narasi, Absolut, Regulasi, isi database) memakai flash-lite dulu supaya jatah 3.8-flash tidak terbuang.
- Kuota habis atau kena limit per menit: slot itu dilewati otomatis lalu pindah ke slot berikutnya.
- Privasi: di free tier, Google boleh memakai data yang dikirim untuk meningkatkan produknya. Pertimbangkan sebelum mengirim dokumen internal perusahaan; paket berbayar tidak begitu.

## 4. Akun dan database
Fitur AI (chat, Smart Review, Generator Narasi) wajib login. Ruang Praktis (Scanner PDF, Kompres PNG, Kompres PDF) terbuka tanpa login dan berjalan penuh di browser.

Database memakai SQLite, tidak perlu instal apa-apa. File dibuat otomatis di `data/proper.db`. Struktur tabel ada di `schema.sql`:
- `users`: email, nama, password (di-hash scrypt dengan salt, tidak pernah disimpan polos), role (`admin` atau `user`)
- `sessions`: sesi login. Browser hanya memegang token acak di cookie httpOnly, database hanya menyimpan hash-nya. Berlaku 30 hari, hilang saat keluar.
- `chats`, `messages`: riwayat chat per akun. Pesan pengguna disimpan sebelum AI dipanggil dan dibatalkan bila AI gagal, jadi tidak ada pesan setengah jadi.
- `attachments`: lampiran chat. Berkas disimpan di `data/uploads/<id akun>/<id chat>/`, sehingga setelah chat dibuka lagi dari riwayat, AI tetap bisa membaca lampirannya.
- `best_practice`, `regulasi`, `regulasi_fts`: isi dari Panel Admin

Keamanan dan keawetan data:
- Setiap chat hanya bisa dibuka oleh pemiliknya. Menghapus chat ikut menghapus pesan dan berkas lampirannya.
- Mode WAL dan transaksi dipakai supaya data tidak rusak saat server mati mendadak.
- Backup otomatis tiap 24 jam ke `data/backups/` (7 terakhir). Salin folder `data/` ke tempat lain secara berkala (jangan hanya di server yang sama).
- Login dibatasi 5 kali salah per 10 menit untuk tiap email.
- Pasang di HTTPS dan isi `NODE_ENV=production` supaya cookie login hanya dikirim lewat koneksi aman.

Melihat isi database: pasang DB Browser for SQLite (sqlitebrowser.org), lalu buka `data/proper.db` (salinannya saja, jangan saat server menulis). Reset: hentikan server, hapus folder `data/`.

Catatan hosting: karena database dan lampiran berupa file, pakai hosting dengan penyimpanan tetap (VPS, atau Railway/Render dengan volume). Vercel dan Netlify tidak cocok.

## 5. Mengisi database lewat Panel Admin
1. Daftar dengan akun pertama (otomatis admin), lalu klik ikon admin di bawah sidebar.
2. Best Practice: jatuhkan file Excel/Word/PDF. Excel dengan kolom `Aspek | Nama Perusahaan | Nama Program | Deskripsi Program | Tahun` langsung masuk tanpa AI. Format lain dibaca AI lalu diplot ke kolom yang sama. Data kembar dilewati otomatis.
3. Regulasi: jatuhkan PDF/Word regulasi. Teks dipotong dan diindeks untuk fitur Tanya Regulasi. PDF hasil scan dibaca (OCR) oleh model AI.
4. Cek hasilnya di kotak "Isi database" di bawahnya.

## 6. Cara kerja fitur
- Brainstorm Inovasi dan Ecoinovasi: prompt dari dokumen rencana. Pilih aspek di atas kolom chat supaya semua program aspek itu dikirim ke AI sebagai pembanding. Riwayat chat dan file lampiran ikut terkirim di setiap giliran.
- Tanya Regulasi: AI hanya menjawab dari kutipan regulasi yang ditemukan di database.
- Smart Review: pilih poin, upload file, AI memberi temuan (ok, perlu dicek, kurang). Skor menyusul.
- Generator Narasi, Narasi Simpel: upload Matriks Submisi tahun lalu (kolom # | Kriteria | Isian | Lampiran). AI menulis ulang isian, merapikan tanda baca, kapital, typo, lalu hasil .docx menandai bagian yang perlu diupdate dengan font merah (angka, tahun, lembaga, kegiatan, lokasi).
- Generator Narasi, Hasil Absolut: upload Excel rekap, unduh Excel template 2027 sampai 2023. Aspek Kehati memakai index tanpa penghematan.
- OCR: PDF dan gambar dikirim langsung ke model yang bisa membaca gambar. Word dan Excel diekstrak di server.

## 7. Masalah umum
- "API key belum diisi": cek `.env` ada di folder yang sama dengan `server.js`.
- "Semua slot AI sedang kena limit": tunggu 1 menit, atau tunggu reset harian, atau tambah key dari project Google lain.
- File ditolak: batas 25 MB per file.

## 8. Ruang Praktis
Dibawa dari proyek "Tolong Scannin Di" dan "compressin di", gayanya disamakan dengan web utama. Pustaka (pdf.js, jsPDF, pdf-lib, JSZip) dimuat dari CDN, jadi butuh internet saat dipakai.
- Scanner PDF: 4 preset, noise, kontras, blur, tint kertas, kemiringan, margin, mode warna, A4, pilih halaman tertentu (sisanya dibiarkan asli), pratinjau langsung, proses banyak file, unduh ZIP.
- Kompres PNG: kuantisasi warna dengan dithering, skala resolusi, batas ukuran file dengan penurunan resolusi otomatis, konversi CMYK ke RGB, tempel dengan Ctrl+V.
- Kompres PDF (cara kerja seperti iLovePDF): teks dan vektor tidak diubah, jadi tetap tajam dan bisa dicari. Yang dikompres hanya gambar di dalam PDF (diperkecil dimensinya dan di-encode ulang jadi JPEG), metadata dihapus, dan struktur file dipadatkan. Ada 3 tingkat (Rendah, Rekomendasi, Ekstrem), pengaturan manual, dan batas ukuran file dengan penurunan kualitas otomatis. Kalau hasilnya tidak lebih kecil, file asli dikembalikan. Gambar CMYK, indexed, dan masker dibiarkan asli supaya tampilan tidak rusak.
