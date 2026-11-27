# KUBI — Tutor Pola Bilangan Persegi

KUBI adalah maskot SQUARE ADVENTURE yang bisa diajak mengobrol. Tombol **Tanya KUBI** muncul di semua halaman aplikasi setelah masuk, kecuali saat Final Challenge. Tujuannya agar nilai evaluasi benar-benar hasil kerja siswa.

KUBI punya dua mode, dan **keduanya gratis**:

| | **Mode Petunjuk** (bawaan) | **Mode AI** (opsional) |
|---|---|---|
| Cara kerja | Tutor terprogram di aplikasi (`frontend/src/lib/kubiLocal.js`) | Model AI yang dijalankan di laptop dengan **Ollama** |
| Biaya | Gratis | Gratis (tanpa akun & tanpa saldo) |
| Butuh internet / server | Tidak (jalan di GitHub Pages, Mode Tamu, APK, offline) | Backend + Ollama menyala di laptop (HP di Wi-Fi yang sama) |
| Data siswa | Tidak keluar dari perangkat | Tidak keluar dari laptop |
| Jawaban | Pasti benar (dihitung kode); pertanyaan yang dipahami terbatas pada materi | Bebas bertanya; model kecil bisa keliru dan lebih lambat |

Aplikasi memilih mode secara otomatis. Jika `/api/health` melaporkan `"kubi": true`, KUBI memakai Mode AI. Jika server AI mati, sibuk, atau gagal di tengah percakapan, KUBI langsung beralih ke Mode Petunjuk. Label **Mode AI** atau **Mode Petunjuk** tampil di kepala panel.

**Pembagian tugas saat Mode AI aktif.** Uji dengan model asli menunjukkan model lokal kecil tidak bisa dipercaya untuk memeriksa jawaban. Contohnya, jawaban salah "16" untuk suku ke-8 malah dinilai "Tepat!". Karena itu pembagiannya:
- **Soal, pengecekan jawaban, dan topik inti** (pengertian, selisih, rumus, contoh sehari-hari) **selalu** dijawab Mode Petunjuk, yang pasti benar.
- **AI hanya menjawab pertanyaan bebas** yang tidak dikenali Mode Petunjuk, misalnya "kenapa disebut persegi?" atau "aku sering lupa rumusnya".
- **Penyaring topik di server:** pertanyaan yang jelas bukan matematika dibalas ramah tanpa memanggil model. Penyaring ini hanya aktif untuk model lokal.

Pembagian ini ditentukan oleh `intent` pada `localReply()` dan `AI_INTENTS` di `KubiChat.jsx`.

### Mengapa bukan layanan AI cloud gratis?
- **DeepSeek API** tidak punya paket gratis; harus mengisi saldo. Model DeepSeek gratis di OpenRouter juga sudah dihapus (2026).
- **Gemini API (paket gratis)** dilarang dipakai di aplikasi yang ditujukan untuk pengguna di bawah 18 tahun. Selain itu, isi percakapan di paket gratis dipakai Google dan dapat dibaca peninjau manusia. Sumber: *Gemini API Additional Terms of Service*, efektif 23 Maret 2026.
- **Groq**: kebijakan privasinya menyebut layanannya tidak ditujukan untuk pengguna di bawah 18 tahun.

Karena itu Mode AI memakai model lokal. Siswa SMP tidak mengirim data ke layanan pihak ketiga.

## Mode Petunjuk (tanpa AI)

Yang bisa dilayani:

| Siswa menulis | KUBI melakukan |
|---|---|
| "Suku ke-8 berapa?", "U12?", "suku ketujuh" | Petunjuk bertahap: bayangkan persegi 8 × 8 → hitung n × n → hitung bertahap. Jawaban akhir **tidak** langsung diberikan |
| Menjawab dengan angka | Dicek. Benar → apresiasi + diminta menjelaskan alasan. Salah → tanpa menyalahkan, lalu diberi diagnosis |
| "144 suku ke berapa?", "apakah 50 bilangan persegi?" | Membimbing mencari n × n = 144; menjelaskan mengapa 50 bukan bilangan persegi |
| "Lanjutkan 4, 9, 16, 25" | Mengajak melihat selisih → suku berikutnya; deret yang bukan pola persegi dikenali |
| "Kenapa selisihnya 3, 5, 7?" | Penjelasan "huruf L" (2n − 1), lalu soal selisih |
| "Bagaimana rumusnya?" | Siswa diajak **menemukan sendiri** Uₙ = n² dari tabel |
| "Apa itu pola bilangan persegi?" | Definisi dengan gambar ■ dan pertanyaan cek |
| "Beri aku soal latihan" / "Soal cerita, dong" | Soal acak (suku ke-n, suku ke berapa, suku berikutnya, soal cerita) |
| "Minta petunjuk" / "Jelaskan lengkap" | Petunjuk berikutnya / pembahasan lengkap langkah demi langkah |
| Di luar materi | Diarahkan kembali dengan ramah dan diberi contoh pertanyaan |

Diagnosis jawaban salah:
- n × 2 (mis. suku ke-8 dijawab 16) → "n² artinya n × n, bukan n × 2".
- Menjawab n saja → "itu nomor sukunya (n), yang ditanya Uₙ".
- Suku sebelah (49 untuk suku ke-8) → "itu suku ke-7, cek nomor sukunya".
- Hampir benar → "cek lagi perkalian".
- Setelah 3 kali salah → pembahasan lengkap, lalu tawaran soal serupa.

**Soal cerita mengikuti tahap Literasi Matematis:** memahami konteks dan yang ditanyakan → menentukan n (matematisasi) → strategi Uₙ = n² → menghitung → **menginterpretasikan** arti hasil dalam cerita ("jadi dibutuhkan 36 kursi") → refleksi.

Tombol pilihan muncul di bawah setiap jawaban, sehingga siswa yang bingung harus mengetik apa tidak perlu mengetik (beban ekstrane rendah).

## Mode AI (Ollama, gratis)

```
Siswa (React) ──POST /api/kubi/chat──► FastAPI + system prompt KUBI ──► Ollama (http://localhost:11434/v1/chat/completions)
```

### Menyalakan
1. Pasang Ollama dari <https://ollama.com/download> (Windows).
2. Unduh model sekali (±2 GB): `ollama pull qwen2.5:3b`
3. Isi `backend/.env`:
   ```
   AI_BASE_URL=http://localhost:11434/v1
   AI_MODEL=qwen2.5:3b
   ```
4. Jalankan ulang backend → `/api/health` menampilkan `"kubi": true` → panel KUBI berlabel **Mode AI**.

Pilihan model untuk laptop RAM 8 GB:
- `qwen2.5:3b`: disarankan; bahasa Indonesianya cukup baik.
- `qwen2.5:1.5b`: lebih cepat, kualitas lebih rendah.
- `deepseek-r1:1.5b`: model DeepSeek, lisensi MIT. Bahasa Indonesianya lemah dan lambat karena "berpikir" dulu; tag `<think>` otomatis dibuang.

Model lokal kecil bisa salah hitung, jadi Mode Petunjuk tetap menjadi andalan untuk jawaban pasti.

**Hasil uji dengan model asli** (`qwen2.5:3b`, laptop Ryzen 3 7320U, RAM 7,2 GB, 27 November 2026):

| Hal | Hasil |
|---|---|
| Waktu jawab | ±20–35 dtk untuk pertanyaan pertama (memuat model), selanjutnya ±8–20 dtk |
| Pertanyaan di luar materi | Ditolak ramah oleh penyaring (±2 dtk) ✅ |
| Pertanyaan bebas | Ramah, singkat, berbahasa Indonesia, dan diakhiri pertanyaan. Namun isinya kadang kurang tepat atau janggal, misalnya penjelasan beda pola persegi dan segitiga ⚠️ |
| Memeriksa jawaban | Tidak andal, karena itu diserahkan ke Mode Petunjuk ❌ |

Untuk model lokal, backend juga memakai **contoh percakapan** (`FEW_SHOT`) dan *temperature* 0,3. Backend memakai **prompt ringkas** (`COMPACT_PROMPT`, ±1.500 karakter) agar mudah diikuti model kecil dan muat di jendela konteks Ollama. Untuk layanan cloud dipakai prompt lengkap (`BASE_PROMPT`). Pengaturannya lewat `KUBI_PROMPT_STYLE=auto|ringkas|lengkap`.

Server AI lain yang kompatibel dengan OpenAI juga bisa dipakai dengan mengganti `AI_BASE_URL`, `AI_MODEL`, dan `AI_API_KEY`. Contohnya DeepSeek berbayar. Nama lama `DEEPSEEK_*` tetap diterima.

### Keamanan
- API key (jika memakai layanan cloud) hanya ada di `backend/.env` atau *environment variable* hosting; tidak pernah ada di frontend, APK, atau GitHub. Ollama lokal tidak memerlukan key.
- System prompt disusun di server. Frontend hanya boleh mengirim peran `user`/`assistant`; peran `system` ditolak (422).
- Konteks halaman hanya diterima dari daftar rute yang dikenal.
- Batasan: pesan maksimal 1.200 karakter, riwayat yang diteruskan maksimal 12 pesan, dan rate limit per siswa/IP.
- Error server AI tidak diteruskan mentah ke siswa.

## Riwayat percakapan
Aplikasi sebelumnya tidak punya fitur riwayat chat, jadi **skema database tidak diubah**. Riwayat (maks. 40 pesan) dan soal yang sedang dikerjakan disimpan di perangkat (`localStorage`, kunci `square-adventure:kubi-chat:<id pengguna>`), terpisah per pengguna. Tombol ↺ menghapusnya.

## Berkas
| Bagian | Berkas |
|---|---|
| Mode Petunjuk (tanpa AI) | `frontend/src/lib/kubiLocal.js` |
| Panel chat, pemilihan mode, fallback | `frontend/src/components/KubiChat.jsx` (dipasang di `AppShell.jsx`) |
| Pemanggilan Mode AI, riwayat, format jawaban | `frontend/src/lib/kubi.js` |
| System prompt (lengkap & ringkas), klien AI | `backend/app/services/kubi.py` |
| Endpoint `POST /api/kubi/chat` | `backend/app/routers/kubi.py` |
| Panduan RMT (dimuat ke prompt bila diisi) | `backend/app/content/kubi_rmt.md` |
| Konfigurasi | `backend/app/config.py`, `backend/.env.example` |
| Test | `backend/tests/test_kubi.py`, `frontend/src/lib/kubiLocal.test.js`, `frontend/src/lib/kubi.test.js`, `frontend/src/smoke.test.jsx` |

## Desain pedagogis

| Aspek | Mode Petunjuk | Mode AI (system prompt) |
|---|---|---|
| Identitas | Ramah, ceria, tidak menghakimi, bahasa sederhana | Sama, dinyatakan di prompt |
| Literasi Matematis | Soal cerita bertahap: konteks → diketahui/ditanya → n → Uₙ → interpretasi → refleksi | 7 tahap Literasi Matematis sebagai panduan, bukan format kaku |
| Cognitive Load — intrinsik | Satu langkah per balasan; petunjuk dari konkret (gambar n × n) ke rumus | Langkah kecil, satu ide per jawaban, dasar → kompleks |
| Cognitive Load — ekstrane | Balasan pendek, tombol pilihan, simbol konsisten (n², Uₙ, ×) | Jawaban ±150 kata maks., tanpa LaTeX/tabel |
| Cognitive Load — germane | Rumus ditemukan sendiri dari tabel; diminta menjelaskan alasan; soal serupa | Menghubungkan ke pengetahuan sebelumnya, pertanyaan reflektif |
| Scaffolding | Petunjuk 1 → 2 → 3 → pembahasan lengkap (atas permintaan atau setelah 3 kali salah) | Pola bertahap yang sama, disesuaikan dengan pertanyaan |
| Jawaban salah | Diagnosis miskonsepsi tanpa menyalahkan | Sama, diatur di prompt |

## Model RMT (Rogorius Mathematical Thinking) — status

**Dokumen model RMT belum ditemukan** di proyek ini (sudah dicari di repo serta folder Documents, Downloads, dan Desktop). Sesuai ketentuan, tahapan/sintaks RMT **tidak dikarang** di kedua mode.

Setelah dokumen tersedia:
1. Tulis sintaks/tahapan RMT persis sesuai dokumen di `backend/app/content/kubi_rmt.md` (di luar tanda `<!-- -->`). Isinya otomatis masuk ke system prompt Mode AI.
2. Alur Mode Petunjuk (`kubiLocal.js`) perlu disesuaikan dengan tahapan RMT tersebut; ini membutuhkan isi dokumen untuk dirancang.
3. Perbarui `test_rmt_file_is_empty_until_document_available` di `backend/tests/test_kubi.py`.
