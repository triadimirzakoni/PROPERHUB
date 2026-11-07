-- PROPER Hub 2027: struktur database Postgres (Supabase)
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi file ini > Run. Aman dijalankan berulang.

CREATE TABLE IF NOT EXISTS best_practice(id SERIAL PRIMARY KEY, aspek TEXT NOT NULL DEFAULT '', perusahaan TEXT NOT NULL DEFAULT '', program TEXT NOT NULL DEFAULT '', deskripsi TEXT NOT NULL DEFAULT '', tahun INTEGER NOT NULL DEFAULT 0, UNIQUE(aspek,perusahaan,program,tahun));
CREATE TABLE IF NOT EXISTS regulasi(id SERIAL PRIMARY KEY, sumber TEXT NOT NULL, isi TEXT NOT NULL, tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', isi)) STORED);
CREATE INDEX IF NOT EXISTS i_reg_tsv ON regulasi USING GIN(tsv);

CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, pass_salt TEXT NOT NULL, pass_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at BIGINT);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS chats(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, mode TEXT NOT NULL, title TEXT, aspek TEXT, created_at BIGINT, updated_at BIGINT);
CREATE TABLE IF NOT EXISTS messages(id SERIAL PRIMARY KEY, chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK(role IN ('user','assistant')), text TEXT NOT NULL, created_at BIGINT);
CREATE TABLE IF NOT EXISTS attachments(id SERIAL PRIMARY KEY, chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE, name TEXT, mime TEXT, size INTEGER, path TEXT);
CREATE TABLE IF NOT EXISTS login_fails(k TEXT PRIMARY KEY, n INTEGER NOT NULL, t BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS i_chats_user ON chats(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS i_msg_chat ON messages(chat_id, id);
CREATE INDEX IF NOT EXISTS i_att_chat ON attachments(chat_id);

-- PENTING (keamanan): kunci "anon" Supabase ada di browser. Tanpa RLS, siapa pun yang punya kunci itu bisa membaca tabel ini
-- lewat API publik Supabase (termasuk hash password). RLS tanpa policy = semua akses publik ditolak.
-- Server kita tetap bisa mengakses karena memakai koneksi database langsung (DATABASE_URL).
ALTER TABLE best_practice ENABLE ROW LEVEL SECURITY;
ALTER TABLE regulasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_fails ENABLE ROW LEVEL SECURITY;

-- Bucket penyimpanan lampiran (privat, maks 25 MB per file)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('uploads', 'uploads', false, 26214400)
ON CONFLICT (id) DO NOTHING;
