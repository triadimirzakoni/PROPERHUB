CREATE TABLE IF NOT EXISTS best_practice(id INTEGER PRIMARY KEY, aspek TEXT, perusahaan TEXT, program TEXT, deskripsi TEXT, tahun INTEGER, UNIQUE(aspek,perusahaan,program,tahun));
CREATE TABLE IF NOT EXISTS regulasi(id INTEGER PRIMARY KEY, sumber TEXT, isi TEXT);
CREATE VIRTUAL TABLE IF NOT EXISTS regulasi_fts USING fts5(isi, sumber UNINDEXED, tokenize='unicode61');

CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT, pass_salt TEXT NOT NULL, pass_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, mode TEXT NOT NULL, title TEXT, aspek TEXT, created_at INTEGER, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK(role IN ('user','assistant')), text TEXT NOT NULL, created_at INTEGER);
CREATE TABLE IF NOT EXISTS attachments(id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE, name TEXT, mime TEXT, size INTEGER, path TEXT);
CREATE INDEX IF NOT EXISTS i_chats_user ON chats(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS i_msg_chat ON messages(chat_id, id);
