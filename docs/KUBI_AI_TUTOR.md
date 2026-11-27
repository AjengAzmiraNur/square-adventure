# KUBI — AI Tutor (Groq)

KUBI adalah maskot SQUARE ADVENTURE yang bisa diajak mengobrol dengan AI. Tombol **Tanya KUBI** muncul di semua halaman aplikasi setelah masuk, kecuali saat Final Challenge. Tujuannya agar nilai evaluasi benar-benar hasil kerja siswa.

Semua pengguna memakai **satu alur AI yang sama**: laptop, web GitHub Pages, maupun HP, termasuk Mode Tamu.

## Alur

```
Laptop / GitHub Pages / HP (React)
   └── POST /api/kubi/chat ──► Backend FastAPI di Render (online 24 jam, HTTPS)
                                  + system prompt KUBI, validasi, rate limit
                                  └──► Groq API (llama-3.3-70b-versatile; cadangan llama-3.1-8b-instant)
```

- **Web GitHub Pages** dibuild dengan alamat backend `https://square-adventure-api.onrender.com`. Alamat ini bisa diganti lewat *repository variable* `KUBI_API_URL`; lihat `.github/workflows/deploy-pages.yml`.
- **Laptop** (`MULAI-SQUARE-ADVENTURE.bat` → <http://localhost:8000>) memakai backend laptop dengan `GROQ_API_KEY` yang sama, jadi KUBI-nya sama persis.
- **HP** membuka link GitHub Pages dan memakai backend Render.

### Kenapa Groq?
| Layanan | Gratis tanpa saldo | Boleh untuk aplikasi siswa di bawah 18 tahun |
|---|---|---|
| **Groq** | ✅ | ✅ Diperbolehkan. Pemilik aplikasi bertanggung jawab atas kepatuhan hukum terkait pengguna di bawah umur dan data pribadinya (*Services Agreement* §6.3, 22 Juni 2026). Groq tidak memakai isi percakapan untuk melatih model (§4.2). Pemilik akun Groq harus berusia 18 tahun ke atas (§2). |
| Gemini API gratis | ✅ | ❌ Dilarang untuk aplikasi yang ditujukan atau kemungkinan dipakai pengguna di bawah 18 tahun. Isi percakapan di paket gratis juga dipakai Google dan dapat dibaca peninjau manusia (*Gemini API Additional Terms*, 23 Maret 2026). |
| DeepSeek API | ❌ Harus isi saldo | — |

Karena KUBI dipakai siswa SMP, system prompt melarang KUBI meminta data pribadi. Riwayat obrolan hanya disimpan di perangkat siswa.

### Batas paket gratis
Kira-kira 30 permintaan/menit dan ±1.000 permintaan/hari per model. Angka pastinya ada di <https://console.groq.com/settings/limits>.
- Jika model utama kena batas (429) atau gangguan, backend **otomatis mencoba model cadangan** (`AI_FALLBACK_MODEL`). Kunci API yang salah tidak dicoba ulang.
- Batas per siswa: `KUBI_RATE_LIMIT_PER_MINUTE` (bawaan Render: 8/menit), dihitung per akun (login) atau per IP (Mode Tamu). Di Render, uvicorn dijalankan dengan `--proxy-headers`, sehingga yang dihitung adalah IP asli tiap siswa, bukan IP proxy Render.
- Server gratis Render **tidur** setelah ±15 menit tanpa akses. Saat panel KUBI dibuka, aplikasi "membangunkan" server lewat `/api/health` dan menampilkan *"KUBI sedang bersiap… ±1 menit"*.

## Berkas
| Bagian | Berkas |
|---|---|
| Panel chat, status server, riwayat | `frontend/src/components/KubiChat.jsx` (dipasang di `AppShell.jsx`) |
| Pemanggilan API, cek/bangunkan server, format jawaban | `frontend/src/lib/kubi.js` |
| System prompt, klien AI (Groq + cadangan) | `backend/app/services/kubi.py` |
| Endpoint `POST /api/kubi/chat` | `backend/app/routers/kubi.py` |
| Konfigurasi (`GROQ_API_KEY`, `AI_MODEL`, `AI_FALLBACK_MODEL`, `KUBI_*`) | `backend/app/config.py`, `backend/.env.example`, `render.yaml` |
| Panduan RMT (dimuat ke prompt bila diisi) | `backend/app/content/kubi_rmt.md` |
| Test | `backend/tests/test_kubi.py`, `frontend/src/lib/kubi.test.js`, `frontend/src/smoke.test.jsx` |

## Keamanan
- `GROQ_API_KEY` hanya ada di `backend/.env` (laptop) atau *Environment* Render. Kunci ini tidak pernah ada di frontend, APK, atau GitHub.
- System prompt disusun di server. Frontend hanya boleh mengirim peran `user`/`assistant`; peran `system` ditolak (422).
- Konteks halaman hanya diterima dari daftar rute yang dikenal.
- Batasan: pesan maksimal 1.200 karakter, riwayat yang diteruskan maksimal 12 pesan, dan ada rate limit.
- Error dari Groq tidak diteruskan mentah ke siswa dan API key tidak tercatat di respons.

## Penanganan kondisi
| Kondisi | Yang dilihat siswa |
|---|---|
| Server Render sedang bangun | Pita biru "KUBI sedang bersiap… ±1 menit" |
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

Model 70B jauh lebih patuh pada prompt dibanding model lokal 3B yang pernah diuji (lihat riwayat Git). Walau begitu, AI tetap bisa keliru, jadi panel KUBI menampilkan pengingat "KUBI (AI) bisa keliru. Cek lagi hitunganmu, ya."

## Model RMT (Rogorius Mathematical Thinking) — status

**Dokumen model RMT belum ditemukan** di proyek ini. Sesuai ketentuan, tahapan/sintaks RMT **tidak dikarang**.

Setelah dokumen tersedia:
1. Tulis sintaks/tahapan RMT persis sesuai dokumen di `backend/app/content/kubi_rmt.md` (di luar tanda `<!-- -->`). Isinya otomatis masuk ke system prompt.
2. Perbarui `test_rmt_file_is_empty_until_document_available` di `backend/tests/test_kubi.py`.
