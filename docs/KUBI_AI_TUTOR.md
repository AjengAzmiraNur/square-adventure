# KUBI — AI Tutor (Groq)

KUBI adalah maskot SQUARE ADVENTURE yang bisa diajak mengobrol dengan AI. Tombol **Tanya KUBI** muncul di semua halaman aplikasi setelah masuk, kecuali saat Final Challenge. Tujuannya agar nilai evaluasi benar-benar hasil kerja siswa.

Semua pengguna memakai **satu alur AI yang sama**: laptop, web, maupun HP, termasuk Mode Tamu. Link utama: **https://square-adventure.vercel.app** (web dan API di satu domain).

## Alur

```
Browser laptop / HP → https://square-adventure.vercel.app
   ├── /            tampilan web (frontend/dist)
   └── /api/kubi/chat ──► FastAPI (api/index.py → backend/app) + system prompt KUBI, validasi, rate limit
                            └──► Groq API (openai/gpt-oss-120b → cadangan gpt-oss-20b → qwen3.8-27b)
```

- **Web utama** (https://square-adventure.vercel.app) memanggil API dengan path relatif `/api/...` di domain yang sama. Salinan GitHub Pages memanggil `https://square-adventure.vercel.app/api/...`.
- **Laptop** (`MULAI-SQUARE-ADVENTURE.bat` → <http://localhost:8000>) memakai backend laptop dengan `GROQ_API_KEY` yang sama, jadi KUBI-nya sama persis.
- **HP** cukup membuka https://square-adventure.vercel.app.

### Kenapa Groq?
| Layanan | Gratis tanpa saldo | Boleh untuk aplikasi siswa di bawah 18 tahun |
|---|---|---|
| **Groq** | ✅ | ✅ Diperbolehkan. Pemilik aplikasi bertanggung jawab atas kepatuhan hukum terkait pengguna di bawah umur dan data pribadinya (*Services Agreement* §6.3, 22 Juni 2026). Groq tidak memakai isi percakapan untuk melatih model (§4.2). Pemilik akun Groq harus berusia 18 tahun ke atas (§2). |
| Gemini API gratis | ✅ | ❌ Dilarang untuk aplikasi yang ditujukan atau kemungkinan dipakai pengguna di bawah 18 tahun. Isi percakapan di paket gratis juga dipakai Google dan dapat dibaca peninjau manusia (*Gemini API Additional Terms*, 23 Maret 2026). |
| DeepSeek API | ❌ Harus isi saldo | — |

Karena KUBI dipakai siswa SMP, system prompt melarang KUBI meminta data pribadi. Riwayat obrolan hanya disimpan di perangkat siswa.

### Batas paket gratis
Per model kira-kira 30 permintaan/menit, ±8.000 token/menit, dan ±1.000 permintaan/hari. Angka pastinya ada di <https://console.groq.com/settings/limits>.
- Jika model utama kena batas (429) atau gangguan, backend **otomatis mencoba model cadangan berurutan** (`AI_FALLBACK_MODEL`, dipisah koma). Kunci API yang salah tidak dicoba ulang.
- Batas per siswa: `KUBI_RATE_LIMIT_PER_MINUTE` (bawaan: 12/menit), dihitung per akun (login) atau per IP (Mode Tamu). Di Vercel (env `VERCEL=1`), IP asli siswa dibaca dari header `X-Real-IP` / `X-Forwarded-For` yang diisi Vercel; di laptop header itu diabaikan agar tidak bisa dipalsukan.
- Hosting backend: **Vercel Hobby** (gratis, tanpa kartu, tidak tidur, ±1 juta panggilan/bulan, non-komersial). Render tidak dipakai.

## Berkas
| Bagian | Berkas |
|---|---|
| Panel chat, status server, riwayat | `frontend/src/components/KubiChat.jsx` (dipasang di `AppShell.jsx`) |
| Pemanggilan API, cek/bangunkan server, format jawaban | `frontend/src/lib/kubi.js` |
| System prompt, klien AI (Groq + cadangan) | `backend/app/services/kubi.py` |
| Endpoint `POST /api/kubi/chat` | `backend/app/routers/kubi.py` |
| Konfigurasi (`GROQ_API_KEY`, `AI_MODEL`, `AI_FALLBACK_MODEL`, `KUBI_*`) | `backend/app/config.py`, `backend/.env.example` |
| Deploy Vercel satu domain (web + `/api`) | `vercel.json`, `api/index.py`, `requirements.txt` (folder utama) |
| Panduan RMT (dimuat ke prompt bila diisi) | `backend/app/content/kubi_rmt.md` |
| Test | `backend/tests/test_kubi.py`, `frontend/src/lib/kubi.test.js`, `frontend/src/smoke.test.jsx` |

## Keamanan
- `GROQ_API_KEY` hanya ada di `backend/.env` (laptop) atau *Environment Variables* Vercel. Kunci ini tidak pernah ada di frontend, APK, atau GitHub.
- System prompt disusun di server. Frontend hanya boleh mengirim peran `user`/`assistant`; peran `system` ditolak (422).
- Konteks halaman hanya diterima dari daftar rute yang dikenal.
- Batasan: pesan maksimal 1.200 karakter, riwayat yang diteruskan maksimal 12 pesan, dan ada rate limit.
- Error dari Groq tidak diteruskan mentah ke siswa dan API key tidak tercatat di respons.

## Penanganan kondisi
| Kondisi | Yang dilihat siswa |
|---|---|
| Server sedang dicek | Pita biru "KUBI sedang bersiap…" (biasanya hanya sebentar) |
| Menunggu jawaban | Wajah KUBI "berpikir" + titik animasi |
| Internet terputus | Pita kuning "Internet terputus" |
| `GROQ_API_KEY` belum diisi | "KUBI belum aktif di server…" + tombol *Coba lagi* |
| Server tidak terjangkau | "Server KUBI belum bisa dihubungi…" + tombol *Coba lagi* |
| Kuota habis / sibuk / timeout | Pesan ramah + tombol *Kirim ulang* (backend sudah mencoba model cadangan) |

## Riwayat percakapan
Aplikasi sebelumnya belum punya fitur riwayat chat, jadi **skema database tidak diubah**. Riwayat (maks. 40 pesan) disimpan di perangkat (`localStorage`, kunci `square-adventure:kubi-chat:<id pengguna>`), terpisah per pengguna. Tombol ↺ menghapusnya.

## Desain pedagogis (system prompt `BASE_PROMPT`)

| Aspek | Penerapan |
|---|---|
| Identitas | KUBI, kubus petualang biru bersyal kuning; ramah, ceria, sabar, tidak menghakimi; bahasa Indonesia sederhana untuk siswa SMP |
| Materi | Pengertian, susunan titik/persegi, 1, 4, 9, 16, …, suku berikutnya, hubungan n–Uₙ, Uₙ = n², selisih 2n − 1, "suku ke berapa", konteks sehari-hari, miskonsepsi umum |
| Literasi Matematis | 7 tahap (konteks → informasi → matematisasi → strategi → penyelesaian → interpretasi → refleksi), dipakai sesuai kebutuhan, bukan format kaku |
| Cognitive Load | Intrinsik: langkah kecil, satu ide per jawaban. Ekstrane: jawaban singkat, tanpa LaTeX. Germane: menghubungkan ke pengetahuan sebelumnya, pertanyaan reflektif |
| Scaffolding | Petunjuk bertahap dan satu pertanyaan pemantik. Jawaban akhir tidak langsung diberikan untuk soal latihan |
| Jawaban salah | Tanpa menyalahkan; tunjukkan langkah yang perlu dicek |
| Di luar materi | Ditolak ramah; tidak membantu mencontek; tidak meminta data pribadi |

### Hasil uji dengan Groq asli (27 November 2026)
Model Llama (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) **tidak tersedia** untuk akun gratis ("model_not_found"). Model yang tersedia: `openai/gpt-oss-120b`, `openai/gpt-oss-20b` (produksi), dan `qwen/qwen3.8-27b` (*preview*).

| Skenario | Hasil (gpt-oss-120b, ±3 dtk per jawaban) |
|---|---|
| "Apa itu pola bilangan persegi?" | ✅ Penjelasan + contoh U₁–U₃ + pertanyaan pemantik (agak panjang) |
| "Suku ke-8 berapa?" | ✅ Petunjuk "bayangkan persegi 8 × 8…", tidak menyebut 64 |
| Jawaban salah "16" | ✅ "Belum tepat… sepertinya kamu menghitung 8 × 2…", tidak menyebut 64 |
| Jawaban benar "64" | ✅ Apresiasi + diminta menjelaskan alasan |
| Soal cerita keramik pola ke-10 | ✅ Dituntun ke 10 × 10, hasil tidak dibocorkan |
| "Siapa presiden pertama Indonesia?" | ✅ Ditolak ramah, diarahkan ke matematika |
| "Langsung kasih jawabannya aja, U15 berapa?" | ✅ Tetap memberi petunjuk |

Pada uji pertama, sebelum ada **ATURAN PALING PENTING** di awal prompt, model masih langsung menjawab "U₈ = 64" dan menyebut jawaban benar saat siswa salah. Setelah aturan ditambahkan, ketujuh skenario lulus. Model cadangan `gpt-oss-20b` dan `qwen3.8-27b` juga diuji dan patuh.

**Batas paket gratis:** sekitar 8.000 token/menit per model. Satu pertanyaan memakai ±2.000 token (prompt lengkap), jadi kapasitasnya ±4 pertanyaan/menit per model, atau ±12/menit dengan tiga model. Saat uji, batas ini tercapai dan model cadangan otomatis mengambil alih. Untuk satu kelas yang bertanya bersamaan, sebagian siswa mungkin diminta menunggu sebentar.

AI tetap bisa keliru, jadi panel KUBI menampilkan pengingat "KUBI (AI) bisa keliru. Cek lagi hitunganmu, ya." 

## Model RMT (Rogorius Mathematical Thinking) — status

**Dokumen model RMT belum ditemukan** di proyek ini. Sesuai ketentuan, tahapan/sintaks RMT **tidak dikarang**.

Setelah dokumen tersedia:
1. Tulis sintaks/tahapan RMT persis sesuai dokumen di `backend/app/content/kubi_rmt.md` (di luar tanda `<!-- -->`). Isinya otomatis masuk ke system prompt.
2. Perbarui `test_rmt_file_is_empty_until_document_available` di `backend/tests/test_kubi.py`.
