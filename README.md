# SQUARE ADVENTURE

**Explore the Pattern, Discover the Square!**

| | Link |
|---|---|
| 🌐 Web aplikasi (+ KUBI AI) | **https://square-adventure.vercel.app** |
| 🪞 Salinan (GitHub Pages) | https://ajengazmiranur.github.io/square-adventure/ |
| 📱 APK Android | https://github.com/AjengAzmiraNur/square-adventure/releases/latest |
| 💻 Kode sumber | https://github.com/AjengAzmiraNur/square-adventure |

### Dua cara memakai

| | **Mode Tamu** (langsung pakai) | **Akun siswa** (login kode) |
|---|---|---|
| Yang dibutuhkan | Cukup ketik nama | Supabase + backend FastAPI |
| Fitur belajar, lab, latihan, 5 game, evaluasi, XP & lencana | ✅ | ✅ |
| Progres tersimpan | Di perangkat/browser itu saja | Di database sekolah, lintas perangkat |
| Terlihat guru (menu Data Siswa) | ❌ | ✅ |
| Penilaian anti-curang di server | ❌ (dinilai di browser) | ✅ |

Buka **https://square-adventure.vercel.app** → **Main sebagai Tamu** → ketik nama → mulai. Tidak perlu memasukkan link Supabase. KUBI (AI tutor) langsung aktif.

Untuk Akun siswa, isi kredensial Supabase di *Environment Variables* proyek Vercel (lihat [langkah 7](#7-deploy-ke-vercel-satu-link-web--kubi-gratis)); web dan backend sudah satu domain, jadi tidak perlu mengatur alamat server. Setiap commit ke `main` otomatis membangun ulang web di Vercel (dan salinan GitHub Pages lewat GitHub Actions).

> Bank soal Mode Tamu (`frontend/src/content/generated/content.json`) diekspor dari `backend/app/content` dengan `python -m scripts.export_content`; test backend memastikan keduanya selalu sama.

SQUARE ADVENTURE adalah aplikasi pembelajaran matematika berbasis permainan untuk siswa SMP dengan materi **Pola Bilangan Persegi**. Siswa berperan sebagai petualang yang menjelajahi empat wilayah — Lembah Kotak, Hutan Pola, Gua Rumus, dan Puncak Tantangan — lalu menaklukkan Kastel Persegi (evaluasi akhir), ditemani karakter pemandu **Kubi**.

Desain penyajiannya didasarkan pada hasil wawancara Cognitive Load (lihat [docs/COGNITIVE_LOAD.md](docs/COGNITIVE_LOAD.md)).

---

## Fitur utama

| Fitur | Isi |
|---|---|
| Landing page | Hero, tentang aplikasi, apa yang dipelajari, fitur unggulan, cara menggunakan |
| Login kode siswa | Kode diverifikasi backend → sesi Supabase Auth asli; rate limit; logout |
| Dashboard | Sapaan, kode, progres, XP & level, misi selesai, bintang, lencana, aktivitas terakhir, rekomendasi misi, peta mini |
| Adventure Map | 4 level terbuka bertahap + Kastel Persegi; level terbuka dapat diulang |
| Materi 4 level | 8 langkah per level: tujuan, konsep, ilustrasi interaktif, contoh bilangan, langkah, contoh soal bertahap, latihan singkat, rangkuman + selesaikan misi |
| Square Laboratory | Visualisasi pola, Interactive Pattern Builder, Number Pattern Explorer, Formula Calculator (dengan validasi), Menara 3D (Three.js) |
| Training Zone | Beginner / Intermediate / Expert, 36 soal, 9 jenis soal; petunjuk → pembahasan langkah demi langkah |
| Square Playground | Square Hunter, Complete the Pattern, Find the Next Number (berwaktu, 3 tingkat), Square Formula Challenge, Square Adventure Quest |
| Final Challenge | 10/15/20 soal, timer opsional, navigasi nomor, periksa kembali, skor otomatis, pembahasan, riwayat |
| Gamifikasi | XP, 6 level petualang, bintang, 9 lencana, notifikasi |
| Profil & Riwayat | Data pribadi, nilai, lencana, riwayat aktivitas dengan filter |
| Data Siswa (guru) | Tambah siswa & kode, aktif/nonaktifkan |
| **KUBI — AI tutor** | Chat dengan KUBI (AI, **gratis** via Groq) di semua halaman — laptop, web GitHub Pages, dan HP memakai server AI yang sama. Petunjuk bertahap, cek jawaban, contoh & soal cerita; riwayat obrolan per pengguna; disembunyikan saat Final Challenge. Lihat [docs/KUBI_AI_TUTOR.md](docs/KUBI_AI_TUTOR.md) |

## Teknologi

- **Frontend**: React 18 + Vite 5, Tailwind CSS 3, Lucide React, React Router, supabase-js, Three.js, SVG, CSS animation
- **Backend**: Python + FastAPI (penilaian, XP, lencana, login kode, data guru, AI tutor KUBI)
- **KUBI (AI tutor)**: [Groq](https://console.groq.com) (gratis tanpa saldo), model `openai/gpt-oss-120b` (cadangan otomatis `openai/gpt-oss-20b` → `qwen/qwen3.8-27b`), dipanggil **hanya dari backend**
- **Database & Auth**: Supabase (PostgreSQL + Supabase Auth) dengan Row Level Security
- **Android**: Capacitor 6

### Arsitektur singkat

```
Browser / Android (React)
   ├── baca data milik sendiri ──► Supabase (anon key + RLS)
   ├── login, jawab soal, main game ──► FastAPI ──► Supabase (service role, hanya di server)
   └── tanya KUBI ──────────────────► /api/kubi/chat (FastAPI di Vercel, domain yang sama) ──► Groq API (GROQ_API_KEY, hanya di server)
```

- Kunci jawaban (`quiz_questions`) dan ronde permainan (`game_sessions`) **tidak dapat dibaca siswa** (RLS tanpa policy). Semua penilaian dilakukan di server.
- Siswa hanya bisa **membaca** data miliknya; semua penulisan skor/XP/lencana dilakukan backend, sehingga skor tidak dapat dimanipulasi dari frontend.
- XP hanya diberikan untuk peningkatan skor terbaik → refresh atau mengulang tidak menimbun XP.

## Struktur folder

```
.
├── README.md
├── vercel.json                  # Vercel satu domain: build frontend + /api/... → api/index.py
├── requirements.txt             # dependensi Python fungsi Vercel (sama dengan backend/requirements.txt)
├── api/
│   └── index.py                 # titik masuk Vercel → FastAPI backend/app
├── docs/
│   ├── COGNITIVE_LOAD.md        # hasil wawancara → keputusan desain
│   ├── KUBI_AI_TUTOR.md         # chatbot KUBI: alur, keamanan, system prompt, status RMT
│   └── TESTING.md               # panduan & status pengujian
├── supabase/
│   ├── migrations/0001_square_adventure_schema.sql   # tabel, index, fungsi, RLS
│   └── seed.sql                 # level, kuis, 72 soal, 5 game, 9 lencana (dibuat otomatis)
├── backend/
│   ├── .env.example
│   ├── requirements.txt / requirements-dev.txt
│   ├── app/
│   │   ├── main.py              # aplikasi FastAPI
│   │   ├── config.py, deps.py
│   │   ├── auth_provider.py     # Supabase Auth (GoTrue)
│   │   ├── repository.py        # akses data Supabase (PostgREST)
│   │   ├── content/             # bank soal & katalog (sumber seed), kubi_rmt.md (panduan RMT untuk KUBI)
│   │   ├── services/            # grading, games, gamification, accounts, kubi (Mode AI + system prompt)
│   │   └── routers/             # auth, lessons, quizzes, games, admin, kubi
│   ├── scripts/
│   │   ├── generate_seed.py     # membuat supabase/seed.sql
│   │   └── create_user.py       # membuat akun guru/siswa dari terminal
│   └── tests/                   # 136 test pytest
└── frontend/
    ├── .env.example
    ├── capacitor.config.json
    ├── android/                 # proyek Android (Capacitor)
    └── src/
        ├── pages/               # Landing, Login, Dashboard, AdventureMap, Lesson, Laboratory,
        │                        # Training, Playground, GamePage, FinalChallenge, Achievements,
        │                        # Profile, History, TeacherStudents, NotFound
        ├── components/          # AppShell, Kubi, KubiChat, SquareGrid, MapPath, quiz/, games/, lesson/, lab/
        ├── context/             # Auth, Progress, Toast
        ├── content/             # konten materi & info permainan
        └── lib/                 # supabase, api, kubi (chat KUBI), squares (matematika), levels
```

---

## Cara cepat memakai aplikasi

> Langkah sekali saja: buat proyek Supabase dan isi database (Instalasi langkah 1–2), lalu isi `backend/.env` (langkah 3) dan buat akun guru (langkah 4).

**Laptop** — klik dua kali **`MULAI-SQUARE-ADVENTURE.bat`**. Server berjalan dan browser terbuka di <http://localhost:8000>. Backend sekaligus menyajikan tampilan aplikasi, jadi tidak perlu Node.js untuk memakai.

**HP Android** — pasang **`SquareAdventure.apk`** (izinkan "instal dari sumber tidak dikenal"). Saat pertama dibuka, layar **Pengaturan Server** muncul:

| Kolom | Isi |
|---|---|
| Supabase Project URL | `https://xxxx.supabase.co` |
| Supabase anon key | anon / publishable key (bukan service role) |
| Alamat backend | `http://IP-LAPTOP:8000` (ditampilkan di jendela `MULAI-SQUARE-ADVENTURE.bat`; HP & laptop di Wi-Fi yang sama) atau URL HTTPS backend yang sudah di-deploy |

Tekan **Tes koneksi**, lalu **Simpan**. Pengaturan bisa diubah lagi lewat tautan *Pengaturan Server* di halaman masuk. HP juga bisa langsung membuka `http://IP-LAPTOP:8000` di browser tanpa memasang APK.

> Jika HP tidak bisa terhubung ke laptop, izinkan Python melalui Windows Firewall (jaringan *Private*) saat diminta.

## Instalasi

Prasyarat: **Node.js 20+** dan **Python 3.11+**.

### 1. Membuat proyek Supabase

1. Daftar/masuk di <https://supabase.com> → **New project**. Simpan password database.
2. Buka **Project Settings → API**, catat:
   - Project URL → `SUPABASE_URL` / `VITE_SUPABASE_URL`
   - anon / publishable key → `SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`
   - service_role / secret key → `SUPABASE_SERVICE_ROLE_KEY` (**hanya** untuk backend)
3. **Authentication → Sign In / Providers → Email**: pastikan provider Email aktif. (Akun siswa dibuat backend dengan email internal yang sudah dikonfirmasi; tidak ada email yang dikirim.)

### 2. Migrasi database

Cara termudah — Supabase **SQL Editor**:

1. Tempel dan jalankan isi `supabase/migrations/0001_square_adventure_schema.sql`.
2. Tempel dan jalankan isi `supabase/seed.sql`.

Atau dengan Supabase CLI: `supabase link --project-ref <ref>` lalu `supabase db push`, kemudian jalankan `seed.sql` di SQL Editor.

Jika bank soal di `backend/app/content/questions.py` diubah, buat ulang seed: `python -m scripts.generate_seed` (dari folder `backend`), lalu jalankan lagi `seed.sql` (aman diulang).

### 3. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows   (macOS/Linux: source .venv/bin/activate)
pip install -r requirements-dev.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
```

Isi `backend/.env` (lihat komentar di dalamnya). Buat `STUDENT_PASSWORD_SECRET` acak:

```bash
python -c "import secrets;print(secrets.token_urlsafe(48))"
```

> Jangan ubah `STUDENT_PASSWORD_SECRET` setelah siswa didaftarkan, karena password akun Supabase diturunkan dari rahasia ini.

Jalankan:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Cek <http://localhost:8000/api/health> → `"configured": true` (dan `"kubi": true` jika Mode AI KUBI sudah diatur). Dokumentasi API: <http://localhost:8000/docs>.

### 3b. Mengaktifkan KUBI (AI tutor, Groq gratis)

1. Buat API key gratis di <https://console.groq.com/keys>. Login bisa dengan Google/GitHub, tanpa kartu kredit dan tanpa saldo. Pemilik akun harus berusia 18 tahun ke atas.
2. Isi `backend/.env`:
   ```
   GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxx
   ```
3. Jalankan ulang backend, lalu cek `/api/health` → `"kubi": true`.
4. Di aplikasi, tekan **Tanya KUBI** di pojok kanan bawah.

Untuk web dan HP, KUBI sudah online di **https://square-adventure.vercel.app** (lihat [langkah 7](#7-deploy-ke-vercel-satu-link-web--kubi-gratis)).

> `GROQ_API_KEY` **hanya** ditaruh di `backend/.env` atau *Environment Variables* Vercel. Jangan di `frontend/.env`, karena nilai `VITE_*` ikut terbundel ke aplikasi dan bisa dilihat siapa pun. `.env` sudah ada di `.gitignore`.
>
> Batas paket gratis Groq per model kira-kira 30 permintaan/menit, ±8.000 token/menit, dan ±1.000 permintaan/hari; cek angka pastinya di <https://console.groq.com/settings/limits>. Satu pertanyaan KUBI memakai ±2.000 token, jadi satu model melayani ±4 pertanyaan/menit. Jika kuota satu model habis, backend otomatis memakai model cadangan berikutnya, sehingga kapasitas totalnya ±12 pertanyaan/menit. Batas per siswa diatur dengan `KUBI_RATE_LIMIT_PER_MINUTE`.
>
> Groq tidak memakai isi percakapan untuk melatih model. Aplikasi untuk pengguna di bawah umur diperbolehkan, tetapi pemilik aplikasi bertanggung jawab atas kepatuhan hukum terkait data pribadi anak. Karena itu KUBI diinstruksikan untuk tidak meminta data pribadi. Gemini API gratis **tidak** dipakai, karena ketentuannya melarang aplikasi untuk pengguna di bawah 18 tahun.
>
> Panduan model RMT untuk KUBI diisi di `backend/app/content/kubi_rmt.md`. Saat ini masih kosong karena dokumen RMT belum tersedia.

### Menjalankan di VS Code

1. Buka folder proyek di VS Code → **Terminal → New Terminal**.
2. Terminal 1 (backend): `cd backend`, aktifkan venv (`.venv\Scripts\activate`), lalu `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.
3. Terminal 2 (frontend, butuh Node.js 20+): `cd frontend`, lalu `npm install` (sekali) dan `npm run dev` → buka <http://localhost:5173>.
4. Masuk (kode siswa atau Mode Tamu) → tombol **Tanya KUBI**.

### 5. Frontend (laptop)

```bash
cd frontend
npm install
copy .env.example .env            # isi VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL
npm run dev
```

Buka <http://localhost:5173>. Untuk versi produksi: `npm run build` lalu `npm run preview`, atau unggah folder `dist/` ke hosting statis (aplikasi memakai HashRouter sehingga tidak perlu aturan rewrite).

### 6. Android (Capacitor)

Prasyarat: **Android Studio** (beserta Android SDK & JDK 17).

APK debug siap pakai sudah tersedia: **`SquareAdventure.apk`** di folder utama. Alamat server diatur dari dalam aplikasi (lihat *Cara cepat*), jadi APK tidak perlu dibuild ulang ketika kredensial berubah.

- Backend dapat berupa laptop di Wi-Fi yang sama (`http://IP-LAPTOP:8000`) atau FastAPI yang di-deploy dengan HTTPS (mis. Vercel). Supabase bukan hosting FastAPI.
- `capacitor.config.json` memakai `androidScheme: "http"` dan `cleartext: true` agar backend HTTP di jaringan lokal dapat dihubungi. Untuk rilis publik dengan backend HTTPS, sebaiknya ubah ke `"androidScheme": "https"` dan hapus `cleartext`.

Membangun ulang APK (Android Studio, atau JDK 17 + Android SDK 34):

```bash
cd frontend
npm run cap:sync                      # vite build + cap sync android
cd android && gradlew assembleDebug   # hasil: android/app/build/outputs/apk/debug/app-debug.apk
# atau: npm run cap:open → Android Studio → Build → Build APK(s)
```

Untuk rilis Play Store gunakan **Build → Generate Signed App Bundle** di Android Studio.

### 7. Deploy ke Vercel (satu link: web + KUBI, gratis)

Seluruh aplikasi (tampilan web **dan** backend FastAPI) disajikan oleh **satu proyek Vercel** di **https://square-adventure.vercel.app**:

| Alamat | Isi |
|---|---|
| `https://square-adventure.vercel.app/` | Tampilan web (hasil `vite build` dari `frontend/`) |
| `https://square-adventure.vercel.app/api/...` | Backend FastAPI (`api/index.py` → `backend/app`), termasuk KUBI `/api/kubi/chat` |

Frontend memanggil API dengan **path relatif** `/api/...`, sehingga otomatis berjalan di domain Vercel mana pun. Konfigurasinya ada di:
- `vercel.json`: perintah build frontend, folder hasil `frontend/dist`, dan aturan yang mengarahkan `/api/...` ke fungsi Python;
- `api/index.py`: titik masuk fungsi Python;
- `requirements.txt` di folder utama: dependensi Python untuk Vercel.

Paketnya **Vercel Hobby**: gratis, tanpa kartu kredit, tidak tidur, dan hanya untuk non-komersial.

Pengaturan proyek Vercel `square-adventure`:

| Pengaturan | Nilai |
|---|---|
| Root Directory | `./` (kosong / folder utama repo) |
| Framework Preset | *Other* (diatur oleh `vercel.json`) |
| Build & Output | dari `vercel.json` (biarkan *override* mati) |
| Environment Variables | `GROQ_API_KEY` (Production). Opsional untuk login kode siswa: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STUDENT_PASSWORD_SECRET` (backend) serta `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (frontend) |
| Git | Repo `AjengAzmiraNur/square-adventure`, branch produksi `main` |

Setiap push ke `main` membuat Vercel otomatis membangun ulang web dan backend. GitHub Actions juga tetap memperbarui salinan GitHub Pages, yang memanggil backend `https://square-adventure.vercel.app`.

> Laptop tetap bisa dipakai tanpa Vercel: `MULAI-SQUARE-ADVENTURE.bat` (backend menyajikan web di <http://localhost:8000>), atau `npm run dev` di `frontend` yang meneruskan `/api` ke `localhost:8000` lewat proxy Vite.

## Pengujian

```bash
cd backend && .venv\Scripts\python -m pytest -q     # 136 test
cd frontend && npm test && npm run build            # 44 test + build
```

Status lengkap (termasuk apa yang **belum** diuji) ada di [docs/TESTING.md](docs/TESTING.md).

## Keamanan

- Service role key dan `GROQ_API_KEY` hanya di `backend/.env` / Environment Variables Vercel; frontend hanya memakai anon key.
- System prompt KUBI disusun di server; frontend tidak dapat mengirim pesan berperan `system`.
- RLS aktif di semua tabel; siswa hanya dapat membaca baris miliknya.
- Kunci jawaban & ronde permainan hanya dapat dibaca backend.
- Validasi input di frontend dan backend; rate limit login; penilaian & XP di server.
- File `.env` tidak boleh di-commit (sudah ada di `.gitignore`).

## Materi (ringkas)

Pola bilangan persegi: 1, 4, 9, 16, 25, 36, … Suku ke-n berbentuk persegi n × n, sehingga **Uₙ = n²**. Selisih antarsuku 3, 5, 7, 9, … karena memperbesar persegi (n−1) × (n−1) menjadi n × n menambah 2n − 1 kotak.
