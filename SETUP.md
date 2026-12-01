# PROPER Hub 2027: Panduan Setup

## 1. Yang perlu disiapkan
- Akun GitHub (kode sudah di sana), akun Supabase (supabase.com), akun Vercel (vercel.com)
- 5 API key Gemini (lihat langkah 3)
- Node.js 20 atau lebih baru hanya kalau mau mencoba di laptop (nodejs.org, pilih LTS)

## 2. Pasang dari nol
### A. Supabase (sekali saja)
1. Di supabase.com klik New project. Region pilih Singapore. Buat password database yang hanya berisi huruf dan angka, lalu simpan.
2. Buka SQL Editor, New query, tempel seluruh isi `schema.sql`, klik Run. Ini membuat semua tabel, mengunci akses publik (RLS), dan membuat bucket lampiran bernama `uploads`.
3. Klik tombol Connect di bagian atas dashboard, pilih tab ORMs/Connection string, ambil alamat **Transaction pooler** (port 6543). Ganti `[YOUR-PASSWORD]` dengan password tadi. Ini nilai `DATABASE_URL`. Jangan pakai Direct connection: alamat itu hanya IPv6 dan tidak bisa dijangkau Vercel.
4. Buka Project Settings, API Keys: salin Project URL (`SUPABASE_URL`), kunci anon/public (`SUPABASE_ANON_KEY`), dan kunci service_role (`SUPABASE_SERVICE_KEY`, rahasia).

### B. Vercel
1. Pastikan repo GitHub berisi `.gitignore` dari proyek ini, supaya `.env` tidak ikut terunggah.
2. Di Vercel: Add New, Project, pilih repo, Framework Preset biarkan Other (vercel.json sudah mengatur). Sebelum Deploy, buka Environment Variables dan isi: `API_KEY_1`..`API_KEY_5`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`, dan (opsional) `PROVIDER`, `ADMIN_EMAIL`, `ALLOW_SIGNUP`.
3. Klik Deploy. Setelah selesai, buka alamat yang diberikan Vercel dan daftar dengan akun pertama (otomatis admin).
4. Setiap kali kamu push ke GitHub, Vercel otomatis memasang versi terbaru. Mengubah Environment Variables baru berlaku setelah Redeploy.

### C. Mencoba di laptop (opsional)
1. `npm install`
2. Salin `.env.example` menjadi `.env` (Windows: `copy .env.example .env`) dan isi dengan nilai yang sama seperti di Vercel.
3. `npm start`, buka http://localhost:3000. Di terminal harus muncul "API key terbaca: 5". Laptop dan Vercel memakai database Supabase yang sama.

## 3. Isi file .env
- `PROVIDER`: `gemini` (default) atau `anthropic`
- `API_KEY_1` sampai `API_KEY_5`: tempel key satu per baris. Boleh kurang dari 5.
- `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`: lihat langkah 2A. Wajib.
- `ADMIN_EMAIL` (opsional): email yang otomatis jadi admin saat mendaftar. Tanpa ini, akun pertama yang mendaftar jadi admin.
- `ALLOW_SIGNUP`: isi `false` untuk menutup pendaftaran setelah semua anggota tim punya akun
- `NODE_ENV`: di Vercel sudah otomatis `production`, tidak perlu diisi
- `MODELS_HI` dan `MODELS_LO`: urutan model. Biarkan default kecuali kamu mau mengubah. Hanya model Gemini Flash-Lite yang dipakai; nama model lain di sini diabaikan.
- `TAVILY_API_KEY` (opsional): kalau diisi, tombol "Web" di chat mencari lewat Tavily lalu hasilnya dikirim ke AI sebagai konteks. Kalau kosong, dipakai Google Search bawaan Gemini.

### Soal limit Gemini free tier (penting)
- Limit dihitung per project Google, bukan per API key. Lima key dari satu project berbagi satu jatah yang sama, jadi rolling-nya percuma. Di aistudio.google.com/apikey pilih "Create API key in new project" untuk tiap key.
- Kuota juga dihitung per model, jadi tiap project punya jatah terpisah untuk setiap model. Server ini memutar kombinasi (key x model).
- Angka terbaru yang kutemukan (Oktober 2026, bisa berubah): gemini-3.5-flash-lite dan gemini-3.1-flash-lite sekitar 500 permintaan per hari per project, 10-15 per menit. gemini-3.8-flash hanya sekitar 20 per hari dan 5 per menit. Google sudah tidak menerbitkan tabel limit per model, jadi cek angka pastinya di aistudio.google.com/rate-limit.
- Jatah harian reset tengah malam waktu Pasifik, kira-kira pukul 15.00 WIB.
- Pembagian tugas: Brainstorm Inovasi dan Ecoinovasi mencoba 3.8-flash dulu (kualitas terbaik), lalu turun ke flash-lite saat jatahnya habis. Tugas lain (Smart Review, Narasi, Absolut, Regulasi, isi database) memakai flash-lite dulu supaya jatah 3.8-flash tidak terbuang.
- Kuota habis atau kena limit per menit: slot itu dilewati otomatis lalu pindah ke slot berikutnya.
- Privasi: di free tier, Google boleh memakai data yang dikirim untuk meningkatkan produknya. Pertimbangkan sebelum mengirim dokumen internal perusahaan; paket berbayar tidak begitu.

## 4. Akun dan database
Fitur AI (chat, Smart Review, Generator Narasi) wajib login. Ruang Praktis (Scanner PDF, Kompres PNG, Kompres PDF, Gabung PDF) terbuka tanpa login dan berjalan penuh di browser.

Database memakai Postgres di Supabase. Struktur tabel ada di `schema.sql`:
- `users`: email, nama, password (di-hash scrypt dengan salt, tidak pernah disimpan polos), role (`admin` atau `user`)
- `sessions`: sesi login. Browser hanya memegang token acak di cookie httpOnly, database hanya menyimpan hash-nya. Berlaku 30 hari, hilang saat keluar.
- `chats`, `messages`: riwayat chat per akun. Pesan pengguna disimpan sebelum AI dipanggil dan dibatalkan bila AI gagal, jadi tidak ada pesan setengah jadi.
- `attachments`: catatan lampiran chat. Berkasnya disimpan di Supabase Storage (bucket `uploads`, privat), sehingga setelah chat dibuka lagi dari riwayat, AI tetap bisa membaca lampirannya.
- `best_practice`, `regulasi`: isi dari Panel Admin. Pencarian regulasi memakai full-text search Postgres.
- `login_fails`: pencatat percobaan login salah (maks 5 kali per 10 menit untuk tiap email)

Unggah berkas: berkas kecil dikirim lewat server. Berkas besar (total di atas 3,5 MB) diunggah browser langsung ke Supabase Storage karena Vercel membatasi isi permintaan sekitar 4,5 MB. Batas per file tetap 25 MB. Berkas sementara (Smart Review, Narasi, Panel Admin) dihapus otomatis setelah diproses.

Keamanan: kunci anon ada di browser, jadi semua tabel dikunci dengan RLS (tanpa policy) dan hanya server yang bisa mengakses data. Setiap chat hanya bisa dibuka pemiliknya. Menghapus chat ikut menghapus pesan dan berkas lampirannya.

Hal yang perlu diketahui tentang Supabase gratis (per Juli 2026, cek supabase.com/pricing):
- Project otomatis di-pause kalau 7 hari tanpa aktivitas. Data tidak hilang, tapi web error sampai kamu klik Restore project di dashboard.
- Tidak ada backup otomatis. Ekspor data berkala sendiri (Dashboard, Database, atau `pg_dump`), atau pakai paket Pro yang punya backup harian.
- Kuota: database 500 MB dan file 1 GB.

Melihat isi database: Dashboard Supabase, Table Editor. Reset: hapus isi tabel dari Table Editor atau jalankan ulang project baru dengan `schema.sql`.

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
- "API key belum diisi": cek Environment Variables di Vercel (atau `.env` di laptop), lalu Redeploy.
- "Pengaturan Supabase belum lengkap": salah satu dari `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` belum diisi.
- Error koneksi database / "ENOTFOUND" / "timeout": pastikan `DATABASE_URL` memakai Transaction pooler (port 6543), password benar, dan project Supabase tidak sedang di-pause.
- "relation ... does not exist": `schema.sql` belum dijalankan di SQL Editor.
- Unggah berkas besar gagal: pastikan bucket `uploads` ada (dibuat oleh `schema.sql`) dan `SUPABASE_ANON_KEY` terisi.
- Proses AI terputus di tengah: fungsi Vercel dibatasi 300 detik (diatur di `vercel.json`, batas maksimum paket Hobby). Kalau Vercel menolak deploy karena `maxDuration`, turunkan angkanya jadi 60. Pecah dokumen yang sangat besar.
- AI lambat atau gagal terus: (1) buka Panel Admin, klik "Cek koneksi AI" untuk melihat tiap model: OK atau gagal, berapa detik, dan alasannya. (2) Di chat, admin melihat baris kecil di bawah tiap jawaban berisi rincian waktu: siap kirim, kata pertama, model yang menjawab, jumlah percobaan, dan jumlah potongan. Kalau "kata pertama" besar, penyebabnya di Gemini (antrean atau berpikir lama), bukan di aplikasi. Kalau "siap kirim" besar, penyebabnya database atau region. (3) Kalau model utama belum mengirim kata pertama dalam sekitar 8 detik, model dan key lain otomatis ikut balapan, dan yang pertama menjawab dipakai. Mode berpikir diatur rendah; ubah lewat Environment Variable `AI_THINK` (`minimal`, `low`, `medium`, `high`, atau `off`).
- "Semua slot AI sedang kena limit": tunggu 1 menit, atau tunggu reset harian, atau tambah key dari project Google lain.
- File ditolak: batas 25 MB per file.

## 8. Ruang Praktis
Dibawa dari proyek "Tolong Scannin Di" dan "compressin di", gayanya disamakan dengan web utama. Pustaka (pdf.js, jsPDF, pdf-lib, JSZip) dimuat dari CDN, jadi butuh internet saat dipakai.
- Scanner PDF: 4 preset, noise, kontras, blur, tint kertas, kemiringan, margin, mode warna, A4, pilih halaman tertentu (sisanya dibiarkan asli), pratinjau langsung, proses banyak file, unduh ZIP.
- Kompres PNG: kuantisasi warna dengan dithering, skala resolusi, batas ukuran file dengan penurunan resolusi otomatis, konversi CMYK ke RGB, tempel dengan Ctrl+V.
- Kompres PDF (cara kerja seperti iLovePDF): teks dan vektor tidak diubah, jadi tetap tajam dan bisa dicari. Yang dikompres hanya gambar di dalam PDF (diperkecil dimensinya dan di-encode ulang jadi JPEG), metadata dihapus, dan struktur file dipadatkan. Ada 3 tingkat (Rendah, Rekomendasi, Ekstrem), pengaturan manual, dan batas ukuran file dengan penurunan kualitas otomatis. Kalau hasilnya tidak lebih kecil, file asli dikembalikan. Gambar CMYK, indexed, dan masker dibiarkan asli supaya tampilan tidak rusak.
- Gabung PDF: gabungkan beberapa PDF jadi satu (pdf-lib, `copyPages`, teks dan vektor tidak diubah). Urutan bisa diatur dengan seret atau tombol panah, A-Z, Z-A, dan balik urutan. Tiap file bisa diambil halaman tertentu saja (contoh `1-3, 5, 8-`). Gambar JPG dan PNG boleh ikut digabung (opsi disesuaikan ke A4). Nama file hasil bisa diatur. PDF terkunci password ditolak dengan pesan jelas.


## Region fungsi Vercel
`vercel.json` memasang region `sin1` (Singapura), dekat database Supabase dan pengguna di Indonesia. Default Vercel adalah Washington (`iad1`), yang membuat tiap query database lebih lambat. Paket Hobby hanya boleh satu region. Kalau Vercel menolak deploy karena `regions`, hapus baris `regions` dari `vercel.json`.

## Model AI
Bawaan aplikasi hanya memakai model gratis (`gemini-3.5-flash-lite` dan `gemini-3.1-flash-lite`). Model berbayar seperti `gemini-3.8-flash` atau versi Pro tidak dipakai karena tidak merespons di paket gratis. Kalau suatu saat memakai paket berbayar, isi Environment Variable `MODELS_HI` (untuk chat) atau `MODELS_LO` (untuk tugas lain) dengan nama model dipisah koma, misalnya `gemini-3.8-flash,gemini-3.5-flash-lite`, lalu Redeploy.

## Ikon web dan popup selamat datang
Ikon ada di `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, dan `site.webmanifest`. Popup selamat datang muncul sekali per browser (disimpan di `localStorage` dengan kunci `ph_welcome_v1`); teksnya ada di fungsi `welcome()` di `public/index.html`.

## Asisten PROPER (kotak chat di beranda)
Kotak chat di beranda sekarang membuka **Asisten PROPER**, chat serbaguna, bukan lagi langsung Brainstorm Inovasi. Tiap pesan dianalisis di server: kalau menyangkut regulasi, kriteria, atau bobot, database regulasi dicari otomatis; kalau meminta ide atau inovasi, program best practice yang paling relevan dilampirkan; pertanyaan umum dijawab tanpa kueri database. Asisten juga mengarahkan ke fitur lain lewat tautan di dalam jawaban. Prompt-nya ada di `prompts/umum.txt` (termasuk PETA FITUR). Brainstorm Inovasi, Ecoinovasi, dan Tanya Regulasi tetap ada sebagai mode khusus.

Fitur lain di chat: judul riwayat dibuat otomatis oleh AI untuk chat baru, status langkah tampil di loader ("Mencari regulasi terkait…"), dan tombol "Word" serta "Excel" di bawah jawaban mengekspor jawaban (Excel hanya bila ada tabel).

## Pencarian web
Tombol "Web" di kotak chat menyalakan pencarian Google lewat Gemini (grounding). Jawaban disertai daftar sumber. Pengaturannya tersimpan di browser. Kalau model yang dipakai menolak fitur ini, aplikasi otomatis menjawab tanpa web dan memberi tahu di status.

## Edit Dokumen Word (Generator Narasi)
Upload file .docx dan instruksi, AI menyusun daftar operasi edit (ganti teks, ubah sel tabel, sisip atau hapus paragraf), lalu mesin menerapkannya sebagai **tracked changes** supaya bisa diterima atau ditolak di Word. Format asli dokumen dipertahankan. Hal yang tidak pasti ditulis sebagai pertanyaan, bukan ditebak. Hasil disimpan sementara di Supabase Storage dan diunduh lewat tautan yang berlaku 15 menit. Instruksi prompt-nya ada di `prompts/docedit.txt`, mesinnya di `lib/docx-engine.js`. Belum mendukung Excel dan PDF.
