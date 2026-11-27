# KUBI — AI Tutor (DeepSeek)

KUBI adalah maskot SQUARE ADVENTURE yang kini juga bisa diajak mengobrol. Tombol **Tanya KUBI** muncul di semua halaman aplikasi setelah masuk (kecuali saat Final Challenge).

## Alur teknis

```
Siswa (React)  ──POST /api/kubi/chat──►  FastAPI (backend)  ──►  https://api.deepseek.com/chat/completions
  riwayat obrolan                         + system prompt KUBI          (DEEPSEEK_API_KEY hanya di server)
  disimpan di perangkat                   + validasi & rate limit
```

| Bagian | Berkas |
|---|---|
| System prompt, klien DeepSeek, pemetaan error | `backend/app/services/kubi.py` |
| Endpoint `POST /api/kubi/chat` | `backend/app/routers/kubi.py` |
| Panduan RMT (dimuat ke prompt bila diisi) | `backend/app/content/kubi_rmt.md` |
| Konfigurasi (`DEEPSEEK_*`, `KUBI_*`) | `backend/app/config.py`, `backend/.env.example` |
| Panel chat | `frontend/src/components/KubiChat.jsx` (dipasang di `AppShell.jsx`) |
| Pemanggilan API, riwayat, format jawaban | `frontend/src/lib/kubi.js` |
| Test | `backend/tests/test_kubi.py`, `frontend/src/lib/kubi.test.js`, `frontend/src/smoke.test.jsx` |

### Keamanan
- API key DeepSeek dibaca dari `backend/.env` (laptop) atau *environment variable* hosting (Render). Tidak ada di frontend, APK, maupun GitHub.
- System prompt disusun di server. Frontend hanya boleh mengirim pesan berperan `user`/`assistant`; peran `system` ditolak (422).
- Konteks halaman hanya diterima dari daftar rute yang dikenal (`PAGE_CONTEXT`); teks lain diabaikan.
- Pesan maks. 1.200 karakter, riwayat yang diteruskan maks. 12 pesan terakhir, rate limit `KUBI_RATE_LIMIT_PER_MINUTE` per siswa (akun) atau per IP (Mode Tamu).
- Error dari DeepSeek tidak diteruskan mentah ke siswa (dicatat di log server tanpa API key).
- Siswa login: token Supabase diverifikasi seperti endpoint lain. Mode Tamu: diizinkan bila `KUBI_ALLOW_GUEST=true`.

### Riwayat percakapan
Aplikasi sebelumnya belum memiliki fitur riwayat chat, sehingga **skema database tidak diubah**. Riwayat disimpan di perangkat (`localStorage`, kunci `square-adventure:kubi-chat:<id pengguna>`, maks. 40 pesan) — terpisah per pengguna, dan bisa dihapus dengan tombol ↺ *Mulai obrolan baru*.

### Penanganan kondisi
| Kondisi | Yang dilihat siswa |
|---|---|
| Sedang menunggu jawaban | Wajah KUBI "berpikir" + titik animasi, tombol kirim nonaktif |
| Internet terputus | Pita kuning "Internet terputus" + pesan ramah, tombol *Kirim ulang* |
| Backend belum diatur / tidak terjangkau | Pesan cara mengatur *Pengaturan Server* |
| `DEEPSEEK_API_KEY` belum diisi | "KUBI belum diaktifkan di server…" (503) |
| API key salah / saldo habis | Pesan ramah untuk memberi tahu guru (503) |
| Terlalu sering bertanya / DeepSeek sibuk | Diminta menunggu sebentar (429) |
| Timeout / respons kosong / tidak valid | Diminta mengirim ulang (504/502) |

## Desain pedagogis dalam system prompt

System prompt lengkap ada di `BASE_PROMPT` (`backend/app/services/kubi.py`). Ringkasannya:

| Aspek | Penerapan |
|---|---|
| Identitas | KUBI, kubus petualang biru bersyal kuning; ramah, ceria, sabar, tidak menghakimi; bahasa Indonesia sederhana untuk siswa SMP |
| Materi | Pengertian, susunan titik/persegi, 1, 4, 9, 16, …, suku berikutnya, hubungan n–Uₙ, Uₙ = n², selisih 2n − 1, "suku ke berapa", konteks sehari-hari, miskonsepsi umum (n² ≠ n × 2, n vs Uₙ, selisih tetap) |
| Literasi Matematis | 7 tahap: memahami konteks → mengidentifikasi informasi → matematisasi → strategi → penyelesaian → interpretasi → evaluasi & refleksi; dipakai sesuai kebutuhan, bukan format kaku |
| Cognitive Load — intrinsik | Langkah kecil, satu ide per jawaban, urutan dasar → kompleks (sama dengan urutan level aplikasi), turunkan tingkat kesulitan bila siswa kesulitan |
| Cognitive Load — ekstrane | Jawaban pendek (±150 kata maks.), terstruktur, tanpa LaTeX/tabel/judul; frontend merapikan sisa notasi (n^2 → n²) |
| Cognitive Load — germane | Menghubungkan ke pengetahuan sebelumnya, siswa diajak menemukan pola, diminta menjelaskan alasan, pertanyaan reflektif |
| Scaffolding | Pahami pertanyaan → petunjuk awal → amati pola → satu pertanyaan pemantik → bantuan lebih konkret → pembahasan lengkap bila perlu → cek pemahaman; tidak langsung memberi jawaban akhir untuk soal latihan |
| Jawaban siswa | Benar → apresiasi spesifik + minta alasan; sebagian → sebut yang tepat dulu; salah → tanpa menyalahkan, tunjukkan langkah yang perlu dicek |
| Di luar materi | Matematika sederhana dijawab singkat lalu dikaitkan kembali; non-matematika ditolak ramah; tidak membantu mencontek; tidak meminta data pribadi; empati & rujuk ke guru/orang tua bila siswa tidak nyaman |
| Konteks halaman | Nama siswa dan halaman yang sedang dibuka (mis. Level 02 Hutan Pola) ditambahkan ke prompt |

Pada **Final Challenge** tombol KUBI disembunyikan agar hasil evaluasi murni hasil kerja siswa.

## Model RMT (Rogorius Mathematical Thinking) — status

**Dokumen model RMT belum ditemukan** di proyek ini (sudah dicari di repo serta folder Documents, Downloads, dan Desktop). Sesuai ketentuan, tahapan/sintaks RMT **tidak dikarang**.

Yang sudah disiapkan: berkas `backend/app/content/kubi_rmt.md`. Selama berkas itu hanya berisi komentar, prompt tidak menyebut RMT. Setelah dokumen tersedia:

1. Tulis sintaks/tahapan RMT persis sesuai dokumen di berkas tersebut (di luar tanda `<!-- -->`), beserta aktivitas KUBI dan siswa per tahap.
2. Jalankan ulang backend — isinya otomatis masuk ke system prompt di bawah judul "Model pembelajaran Rogorius Mathematical Thinking (RMT)".
3. Ubah `test_rmt_file_is_empty_until_document_available` di `backend/tests/test_kubi.py` menjadi pengecekan isi tahapan RMT.

Jika RMT juga perlu masuk ke alur materi/latihan (bukan hanya respons KUBI), itu membutuhkan isi dokumen untuk dirancang.
