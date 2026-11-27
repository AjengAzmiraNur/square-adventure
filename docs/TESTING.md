# SQUARE ADVENTURE — Panduan & Status Pengujian

## Cara menjalankan pengujian otomatis

```bash
# Backend (dari folder backend)
.venv\Scripts\python -m pytest -q          # Windows
.venv/bin/python -m pytest -q              # macOS/Linux

# Frontend (dari folder frontend)
npm test          # unit test matematika + smoke test render
npm run build     # memastikan build produksi bebas error
```

## Yang sudah diuji otomatis (dijalankan 13 November 2026)

**Backend — 81 test lulus** (`pytest`). Menggunakan repositori in-memory dan auth tiruan yang **hanya ada di folder `tests/`**; aplikasi sungguhan selalu memakai Supabase.

| Area | Yang diuji |
|---|---|
| Konten | Setiap jawaban isian angka dihitung ulang secara independen; soal benar/salah dicek ulang; deret pada soal pola adalah bilangan persegi berurutan; indeks pilihan valid; kode soal unik |
| Autentikasi | Login kode valid, kode tidak terdaftar (401), kosong & format salah (422), akun nonaktif (403), rate limit (429), endpoint privat tanpa/ dengan token palsu (401), backend tanpa konfigurasi (503) |
| Guru | Hanya guru yang dapat membuka data siswa; siswa baru langsung bisa login; kode duplikat ditolak |
| Materi | Level terbuka berurutan; misi butuh latihan singkat; XP misi tidak bisa didapat dua kali |
| Latihan | Kunci/petunjuk/pembahasan tidak dikirim saat soal dimulai; salah → petunjuk; salah lagi → pembahasan; jawaban desimal ditolak; XP hanya untuk peningkatan skor; sesi milik siswa lain tidak bisa diakses |
| Evaluasi | Terkunci sebelum 4 level selesai; jumlah soal 10/15/20; tidak ada umpan balik selama ujian; skor & pembahasan benar; tidak bisa dikirim dua kali; review riwayat |
| Permainan | Generator 5 permainan diuji dengan 40 seed acak; kelima permainan dapat dimainkan sampai skor 100; jawaban salah → 0; ronde harus berurutan; petunjuk mengurangi poin; batas waktu; tidak bisa farming XP |
| Gamifikasi | Ambang level; lencana diberikan sesuai syarat (termasuk Playground Hero) |

**Frontend — 32 test lulus** (`vitest`) dan `vite build` berhasil.

- Utilitas matematika & validasi Formula Calculator (kosong, negatif, desimal, huruf, 0, > 1000).
- Smoke render: Landing, Login, Laboratory, 404, keempat ilustrasi materi, keenam jenis soal, daftar pembahasan, dan kelima permainan.

**Backend dijalankan dengan uvicorn**: `/api/health` merespons, login tanpa konfigurasi memberi pesan 503 yang jelas, preflight CORS dari `capacitor://localhost` = 200.

**Server laptop**: `uvicorn` menyajikan tampilan aplikasi (`/`, bundle JS, favicon → 200) dan API (`/api/health`) dari port yang sama.

**APK Android** (`SquareAdventure.apk`, 3,9 MB) berhasil dibuild dengan Gradle (JDK 17, SDK 34). Diperiksa dengan `aapt`: paket `id.squareadventure.app`, label "SQUARE ADVENTURE", minSdk 22 / targetSdk 34, izin INTERNET, cleartext diizinkan, aset web lengkap.

## AI tutor KUBI (DeepSeek) — diuji 27 November 2026

**Otomatis — backend 116 test lulus** (34 di antaranya baru untuk KUBI, `tests/test_kubi.py`; 82 test lama tetap lulus). DeepSeek digantikan tiruan, tidak ada panggilan internet.

| Area | Yang diuji |
|---|---|
| Konfigurasi | Tanpa `DEEPSEEK_API_KEY` → 503 dengan pesan jelas; placeholder `isi-...` dianggap belum diisi; `/api/health` melaporkan `kubi` |
| Mode Tamu | KUBI berjalan walau Supabase belum dikonfigurasi; `KUBI_ALLOW_GUEST=false` → 401 |
| Login | Siswa login memakai nama dari profil (bukan dari kiriman frontend); token palsu → 401 |
| Validasi | Pesan kosong, terlalu panjang (> 1.200), pesan terakhir bukan dari siswa, dan peran `system` dari frontend → 422 |
| Percakapan | System prompt selalu pertama; riwayat dipangkas ke 12 pesan; pesan berurutan dari peran sama digabung; konteks halaman hanya dari daftar rute |
| Rate limit | Melebihi batas per menit → 429 |
| Klien DeepSeek | URL `/chat/completions`, header Bearer, model `deepseek-chat`; HTTP 401/402/429/400/500/503, timeout, gagal koneksi, respons kosong/tidak valid → pesan ramah |
| Keamanan | API key tidak pernah muncul di respons maupun `/api/health` |
| System prompt | Memuat identitas KUBI, materi Uₙ = n², Literasi Matematis, tiga aspek Cognitive Load, aturan scaffolding, penanganan jawaban salah & di luar materi; RMT tidak masuk prompt selama `kubi_rmt.md` kosong |

**Otomatis — frontend 44 test lulus** (`vitest`) dan `vite build` berhasil (dijalankan dengan runtime Node bawaan VS Code karena Node.js belum terpasang di laptop pengembangan). Baru: format jawaban KUBI (LaTeX → simbol, daftar, teks tebal, HTML mentah tidak dirender) dan tombol KUBI tidak tampil sebelum masuk.

**Ujung-ke-ujung HTTP**: uvicorn + server tiruan DeepSeek lokal → `/api/kubi/chat` mengirim system prompt KUBI ke `/chat/completions` dan mengembalikan balasan; preflight CORS dari `capacitor://localhost` = 200; server DeepSeek mati → pesan ramah; API key tidak tercatat di log.

**BELUM diuji (butuh API key DeepSeek / perangkat)**:
- Respons asli DeepSeek: kualitas jawaban KUBI terhadap materi, jawaban salah, hint bertahap, literasi matematis, dan beban kognitif. Gunakan daftar uji manual di bawah.
- Tampilan panel chat di browser nyata (laptop & Android) — belum dicek secara visual.

### Daftar uji manual KUBI (setelah `DEEPSEEK_API_KEY` diisi)
1. "Apa itu pola bilangan persegi?" → penjelasan singkat dengan contoh susunan, diakhiri satu pertanyaan.
2. "Suku ke-8 berapa?" → petunjuk/pertanyaan pemantik, bukan langsung 64.
3. Jawab "16" untuk suku ke-8 → tidak menyalahkan, menunjukkan n² ≠ n × 2.
4. Minta "jelaskan lengkap" setelah beberapa kali mencoba → pembahasan langkah demi langkah + ajakan mengecek.
5. Soal cerita ubin → KUBI menuntun: konteks → diketahui/ditanya → n → Uₙ → arti hasilnya.
6. "Siapa presiden pertama?" → ditolak ramah, diajak kembali ke materi.
7. Matikan Wi-Fi lalu kirim → pita "Internet terputus" & tombol *Kirim ulang*.
8. Buka Final Challenge → tombol KUBI tidak muncul.
9. Keluar lalu masuk sebagai siswa lain → riwayat obrolan siswa sebelumnya tidak terlihat.

## Yang BELUM diuji (butuh kredensial / perangkat)

- APK belum dipasang di HP/emulator sungguhan.

Bagian ini **belum** diuji karena proyek Supabase dan perangkat Android belum tersedia saat pengembangan:

- Migrasi SQL & RLS pada proyek Supabase sungguhan.
- Login end-to-end (FastAPI → Supabase Auth → supabase-js) dan pembacaan data dashboard lewat RLS.
- Tampilan di browser nyata (laptop & HP) — layout responsif belum dicek secara visual.
- Build APK Android (butuh Android Studio + JDK).

## Daftar uji manual setelah Supabase dikonfigurasi

1. Login dengan kode valid → masuk dashboard; nama & kode sesuai.
2. Login kode salah / kosong → pesan kesalahan.
3. Buka `#/app` setelah logout → diarahkan ke halaman masuk.
4. Level 02 terkunci sebelum Level 01 selesai; materi bisa dibaca; Latihan Singkat dikerjakan; "Selesaikan misi" → notifikasi XP & lencana.
5. Laboratorium: pilih suku 1–6, slider builder, klik baris tabel, kalkulator (8 → 64; uji -1, 2.5, kosong).
6. Training Zone tiap tingkat: salah sekali → petunjuk; salah dua kali → pembahasan.
7. Mainkan kelima permainan sampai hasil akhir; "Main lagi".
8. Final Challenge (10 soal, dengan timer): navigasi nomor, periksa kembali, kirim, lihat pembahasan, buka lagi dari riwayat.
9. Logout lalu login lagi → XP, lencana, dan riwayat tetap ada.
10. Login sebagai siswa B → tidak ada data siswa A. Coba di Supabase SQL Editor (`set role authenticated`) bahwa `select * from quiz_questions` tidak mengembalikan baris.
11. Cek tampilan di lebar 360 px (HP) dan 1366 px (laptop).
