// KUBI Mode Petunjuk — tutor terprogram TANPA AI (gratis, offline, berjalan di browser).
// Dipakai saat server AI tidak tersedia. Semua hitungan dihitung pasti oleh kode, jadi
// kunci jawaban selalu benar. Alur bantuan mengikuti prinsip yang sama dengan system prompt
// KUBI: petunjuk bertahap, satu pertanyaan pemantik, apresiasi, tanpa menyalahkan,
// literasi matematis (konteks → diketahui/ditanya → n → Uₙ → arti hasil → refleksi).

export const CHIPS = {
  menu: ['Apa itu pola bilangan persegi?', 'Kenapa selisihnya 3, 5, 7?', 'Bagaimana rumusnya?', 'Beri aku soal latihan'],
  pending: ['Minta petunjuk', 'Jelaskan lengkap'],
  after: ['Beri soal lagi', 'Soal cerita, dong', 'Kenapa selisihnya 3, 5, 7?'],
}

const ORDINAL = {
  pertama: 1, kesatu: 1, kedua: 2, ketiga: 3, keempat: 4, kelima: 5, keenam: 6, ketujuh: 7,
  kedelapan: 8, kesembilan: 9, kesepuluh: 10, kesebelas: 11, keseratus: 100,
}
const SUBSCRIPT = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₙ': 'n' }

const sq = (n) => n * n
const isSquare = (v) => Number.isInteger(Math.sqrt(v))
const fmt = (v) => v.toLocaleString('id-ID')
const sub = (n) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d])
const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)]
const randInt = (a, b, rand) => a + Math.floor(rand() * (b - a + 1))

/** Gambar persegi kecil dengan simbol (hanya untuk n ≤ 5 agar tetap ringkas). */
function drawing(n) {
  if (n < 1 || n > 5) return ''
  return Array.from({ length: n }, () => Array(n).fill('■').join(' ')).join('\n')
}

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[₀-₉ₙ]/g, (c) => SUBSCRIPT[c])
    .replace(/(\d{1,3})(?:\.(\d{3}))+\b/g, (m) => m.replace(/\./g, '')) // 1.024 → 1024
    .replace(/\s+/g, ' ')
    .trim()
}

export const numbersIn = (t) => (t.match(/-?\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(',', '.')))

export function termIndex(t) {
  const m = t.match(/suku\s*(?:ke)?\s*-?\s*(\d{1,4})\b/) || t.match(/\bu\s*_?\s*\{?(\d{1,4})\}?(?!\d)/) ||
    t.match(/(?:susunan|pola|gambar|tingkat|hari|minggu|baris)\s*(?:ke)\s*-?\s*(\d{1,4})\b/)
  if (m) return Number(m[1])
  const w = t.match(/suku\s+(ke[a-z]+|pertama)\b/)
  return w && ORDINAL[w[1]] ? ORDINAL[w[1]] : null
}

/** Deret angka yang dipisah koma, mis. "1, 4, 9, 16". */
export function sequenceIn(t) {
  const m = t.match(/-?\d+(?:\s*,\s*-?\d+){2,}/)
  return m ? m[0].split(',').map((x) => Number(x.trim())) : null
}

const has = (t, words) => words.some((w) => t.includes(w))
const GIVE_UP = ['jelaskan lengkap', 'nyerah', 'menyerah', 'tidak tahu', 'nggak tahu', 'gak tahu', 'gak tau', 'ga tau', 'nggak tau', 'tidak bisa', 'kasih tahu jawab', 'jawabannya apa', 'pembahasan', 'cara lengkap']
const HINT = ['petunjuk', 'hint', 'bantu', 'bingung', 'clue', 'gimana', 'bagaimana caranya', 'caranya']
const QUIZ = ['soal', 'latihan', 'tantangan', 'kuis', 'quiz', 'uji aku', 'tes aku']
const STORY = ['cerita', 'kontekstual', 'sehari-hari', 'kehidupan', 'nyata']

// ---------- Pembuat "pertanyaan aktif" (pending) ----------

function unQuestion(n, { story = null } = {}) {
  const v = sq(n)
  const pic = drawing(n)
  return {
    kind: 'un', n, answer: v, unit: story?.unit || 'kotak', story: Boolean(story), attempts: 0, hintIdx: 0,
    hints: [
      story
        ? `Kita mulai dari **memahami soalnya**. Yang **ditanyakan** adalah banyak ${story.unit} pada ${story.label} ke-${n}. Polanya 1, 4, 9, … sama seperti pola bilangan persegi. Jadi berapa nilai **n** di soal ini?`
        : `Bayangkan suku ke-${n} sebagai **persegi ${n} × ${n}**. Ada berapa baris, dan berapa kotak di setiap baris?`,
      `Pada pola persegi, suku ke-n = **n × n** (n²). Di sini n = ${n}, jadi hitung **${n} × ${n}**. Berapa hasilnya?`,
      `Coba hitung bertahap: ${n} × ${n} = ${n} + ${n} + … (sebanyak ${n} kali). Berapa totalnya?`,
    ],
    solution: [
      story ? `1. **Diketahui:** pola ${story.unit}: 1, 4, 9, 16, … (pola bilangan persegi). **Ditanya:** banyak ${story.unit} pada ${story.label} ke-${n}.` : `1. Suku ke-${n} berbentuk persegi ${n} × ${n}.`,
      `2. n = ${n} (nomor ${story ? story.label : 'suku'}), rumusnya U${sub('n')} = n².`,
      `3. U${sub(n)} = ${n} × ${n} = **${fmt(v)}**.`,
      story ? `4. **Artinya:** pada ${story.label} ke-${n} dibutuhkan ${fmt(v)} ${story.unit}.` : '',
    ].filter(Boolean).join('\n') + (pic ? `\n\n${pic}` : ''),
    interpret: story ? `Jadi, apa arti angka ${fmt(v)} itu di dalam cerita tadi?` : null,
  }
}

function whichQuestion(v) {
  const n = Math.round(Math.sqrt(v))
  return {
    kind: 'which', value: v, answer: n, attempts: 0, hintIdx: 0,
    hints: [
      `Kita cari **n** sehingga **n × n = ${fmt(v)}**. Coba tebak dulu: kira-kira lebih dari 10 atau kurang dari 10?`,
      `Coba beberapa angka: ${n - 1} × ${n - 1} = ${fmt(sq(n - 1))}, lalu ${n + 1} × ${n + 1} = ${fmt(sq(n + 1))}. Bilangan di antaranya berapa?`,
    ],
    solution: `1. Kita cari n dengan n × n = ${fmt(v)}.\n2. ${n} × ${n} = ${fmt(v)}.\n3. Jadi ${fmt(v)} adalah **suku ke-${n}** (U${sub(n)} = ${fmt(v)}).`,
  }
}

function nextQuestion(seq) {
  const last = seq[seq.length - 1]
  const n = Math.round(Math.sqrt(last)) + 1
  return {
    kind: 'next', answer: sq(n), n, attempts: 0, hintIdx: 0,
    hints: [
      `Perhatikan **selisih** antarsuku: ${seq.slice(1).map((x, i) => x - seq[i]).join(', ')}. Selisih berikutnya berapa?`,
      `Selisihnya selalu bertambah 2. Jadi selisih berikutnya ${2 * n - 1}. Berapa ${fmt(last)} + ${2 * n - 1}?`,
    ],
    solution: `1. Selisihnya: ${seq.slice(1).map((x, i) => x - seq[i]).join(', ')} (bertambah 2).\n2. Selisih berikutnya = ${2 * n - 1}.\n3. ${fmt(last)} + ${2 * n - 1} = **${fmt(sq(n))}**.\n4. Cek dengan rumus: ${n} × ${n} = ${fmt(sq(n))} ✔`,
  }
}

function diffQuestion(n) {
  return {
    kind: 'diff', n, answer: 2 * n - 1, attempts: 0, hintIdx: 0,
    hints: [
      `U${sub(n)} = ${sq(n)} dan U${sub(n - 1)} = ${sq(n - 1)}. Berapa selisih keduanya?`,
      `Hitung ${sq(n)} − ${sq(n - 1)}. Atau pakai pola: selisihnya = 2 × ${n} − 1.`,
    ],
    solution: `${sq(n)} − ${sq(n - 1)} = **${2 * n - 1}**. Cocok dengan 2n − 1 = 2 × ${n} − 1 = ${2 * n - 1}. Itu banyak kotak "huruf L" yang ditambahkan.`,
  }
}

const formulaQuestion = () => ({
  kind: 'formula', attempts: 0, hintIdx: 0,
  hints: [
    'Lihat: n = 3 → 9, n = 4 → 16. Angka 9 itu 3 × berapa? Angka 16 itu 4 × berapa?',
    'Ternyata 3 × 3 = 9 dan 4 × 4 = 16. Jadi Uₙ = n × … ?',
  ],
  solution: 'Setiap suku adalah persegi n × n, jadi **Uₙ = n × n = n²**. Contoh: U₅ = 5 × 5 = 25.',
})

const STORIES = [
  { label: 'susunan', unit: 'kursi', text: (n) => `Panitia lomba menyusun kursi membentuk persegi. Susunan ke-1 ada 1 kursi, susunan ke-2 ada 4 kursi, susunan ke-3 ada 9 kursi, dan seterusnya. **Berapa kursi pada susunan ke-${n}?**` },
  { label: 'pola', unit: 'keramik', text: (n) => `Pak Dani memasang keramik berbentuk persegi. Pola ke-1 memakai 1 keramik, pola ke-2 memakai 4 keramik, pola ke-3 memakai 9 keramik. **Berapa keramik yang dibutuhkan untuk pola ke-${n}?**` },
  { label: 'hari', unit: 'bibit', text: (n) => `Bu Sari menanam bibit membentuk kotak persegi. Hari ke-1 ada 1 bibit, hari ke-2 ada 4 bibit, hari ke-3 ada 9 bibit. **Berapa bibit pada hari ke-${n}?**` },
  { label: 'gambar', unit: 'stiker', text: (n) => `Rina menempel stiker membentuk persegi. Gambar ke-1 ada 1 stiker, gambar ke-2 ada 4 stiker, gambar ke-3 ada 9 stiker. **Berapa stiker pada gambar ke-${n}?**` },
]

function storyProblem(rand) {
  const story = pick(STORIES, rand)
  const n = randInt(6, 15, rand)
  return {
    reply: `Ini soal cerita untukmu 📝\n\n${story.text(n)}\n\nSebelum menghitung, coba pikirkan dulu: **apa yang diketahui** dan **apa yang ditanyakan**?`,
    pending: unQuestion(n, { story }),
  }
}

function practiceProblem(rand) {
  const type = pick(['un', 'un', 'which', 'next', 'story'], rand)
  if (type === 'story') return storyProblem(rand)
  if (type === 'which') {
    const n = randInt(6, 15, rand)
    return { reply: `Tantangan! 🎯 **${fmt(sq(n))}** adalah suku ke berapa pada pola bilangan persegi?`, pending: whichQuestion(sq(n)) }
  }
  if (type === 'next') {
    const s = randInt(2, 6, rand)
    const seq = [s, s + 1, s + 2, s + 3].map(sq)
    return { reply: `Lanjutkan polanya! 🔢 **${seq.join(', ')}, …** Berapa suku berikutnya?`, pending: nextQuestion(seq) }
  }
  const n = randInt(5, 20, rand)
  return { reply: `Soal latihan! ✏️ Berapa **suku ke-${n}** dari pola bilangan persegi 1, 4, 9, 16, …?`, pending: unQuestion(n) }
}

// ---------- Memeriksa jawaban ----------

function hintReply(p) {
  const h = p.hints[Math.min(p.hintIdx, p.hints.length - 1)]
  const last = p.hintIdx >= p.hints.length - 1
  return { ...p, hintIdx: p.hintIdx + 1, _text: last ? `${h}\n\nKalau masih bingung, ketik **jelaskan lengkap**, ya.` : h }
}

function solutionReply(p) {
  return `Tidak apa-apa, kita bahas bersama, ya 🙂\n\n${p.solution}\n\nSekarang coba jelaskan dengan kata-katamu sendiri: kenapa caranya begitu? Atau mau coba soal serupa?`
}

const PRAISE = ['Tepat sekali! 🎉', 'Benar! Hebat! ⭐', 'Mantap, jawabanmu benar! 👏', 'Yes, benar! 🙌']

function checkAnswer(p, t, rand) {
  if (p.kind === 'formula') {
    if (/n\s*(\^|²|x|×|\*|kali)\s*(2|n)|kuadrat|pangkat\s*2|n\s*n\b/.test(t)) {
      return { reply: `${pick(PRAISE, rand)} **Uₙ = n²** (n × n). Kamu menemukannya dari pola sendiri! Coba pakai: berapa U${sub(9)}?`, pending: unQuestion(9) }
    }
    if (/2\s*n|n\s*\+\s*n|n\s*(x|×|\*)\s*2/.test(t)) {
      const q = { ...p, attempts: p.attempts + 1 }
      return { reply: 'Hampir! Tapi 2n artinya n × 2. Untuk n = 3, 2n = 6, padahal suku ke-3 = 9. Coba lagi: 9 itu 3 × berapa?', pending: q, chips: CHIPS.pending }
    }
    return null
  }

  const nums = numbersIn(t)
  if (!nums.length) return null
  const ans = nums[nums.length - 1]
  if (ans === p.answer) {
    let reply = `${pick(PRAISE, rand)} `
    if (p.kind === 'un') reply += p.interpret || `U${sub(p.n)} = ${p.n} × ${p.n} = ${fmt(p.answer)}. Coba jelaskan: kenapa suku ke-${p.n} dikali dirinya sendiri?`
    if (p.kind === 'which') reply += `${p.answer} × ${p.answer} = ${fmt(p.value)}, jadi ${fmt(p.value)} adalah suku ke-${p.answer}. Bagaimana caramu menemukannya?`
    if (p.kind === 'next') reply += `${p.n} × ${p.n} = ${fmt(p.answer)}. Kamu pakai cara selisih atau rumus n²?`
    if (p.kind === 'diff') reply += `Selisihnya ${p.answer}, sama dengan 2 × ${p.n} − 1. Itulah "huruf L" yang ditambahkan setiap kali persegi membesar.`
    if (p.interpret) return { reply, pending: { kind: 'interpret', answer: p.answer, unit: p.unit }, chips: [] }
    return { reply, pending: null, chips: CHIPS.after }
  }

  // Langkah awal (petunjuk pertama menanyakan n / banyak baris): menjawab n berarti BENAR untuk langkah itu.
  if (p.kind === 'un' && ans === p.n && !p.nFound && p.hintIdx <= 1) {
    const lead = p.story ? `Tepat, **n = ${p.n}** (nomor ${p.unit === 'kotak' ? 'suku' : 'urutannya'}). Itu langkah matematisasi! ` : `Betul, ada ${p.n} baris dan tiap baris ${p.n} kotak. `
    return { reply: lead + p.hints[1], pending: { ...p, nFound: true, hintIdx: 2 }, chips: CHIPS.pending }
  }

  const q = { ...p, attempts: p.attempts + 1 }
  let diag = ''
  if (p.kind === 'un' || p.kind === 'next') {
    const n = p.n
    if (ans === 2 * n) diag = `Sepertinya kamu menghitung ${n} × 2. Ingat, n² artinya **n × n**, bukan n × 2.`
    else if (ans === n) diag = `${n} itu nomor sukunya (n). Yang ditanya banyak ${p.unit || 'kotak'}nya (Uₙ).`
    else if (ans === sq(n - 1) || ans === sq(n + 1)) diag = `Hampir! ${fmt(ans)} itu suku ke-${ans === sq(n - 1) ? n - 1 : n + 1}. Cek lagi nomor sukunya, ya.`
    else if (Math.abs(ans - p.answer) <= n) diag = `Sudah dekat! Coba cek lagi perkalian ${n} × ${n}.`
  } else if (p.kind === 'which') {
    if (ans > 0 && Number.isInteger(ans)) diag = `Coba cek: ${ans} × ${ans} = ${fmt(sq(ans))}. Itu ${sq(ans) > p.value ? 'terlalu besar' : 'masih kurang'} dari ${fmt(p.value)}.`
    if (ans * 2 === p.value) diag = `Hati-hati: ${ans} × 2 = ${fmt(p.value)}, tapi yang kita cari n × n = ${fmt(p.value)}.`
  } else if (p.kind === 'diff' && ans === p.n * 2) {
    diag = `Hampir! Coba hitung lagi ${sq(p.n)} − ${sq(p.n - 1)}.`
  }

  if (q.attempts >= 3) return { reply: `Kamu sudah berusaha keras! 💪\n\n${p.solution}\n\nMau coba soal lain yang mirip?`, pending: null, chips: CHIPS.after }
  const h = hintReply(q)
  const opener = pick(['Belum tepat, tapi tidak apa-apa — salah itu bagian dari belajar.', 'Hmm, belum pas. Ayo kita cek bersama.', 'Belum benar, tapi kamu sudah mencoba. 👍'], rand)
  return { reply: `${opener} ${diag}\n\n${h._text}`.replace(/ {2,}/g, ' '), pending: h, chips: CHIPS.pending }
}

// ---------- Jawaban topik ----------

const TOPICS = {
  pengertian: () => ({
    reply: 'Pola bilangan persegi adalah urutan bilangan yang bisa disusun menjadi **bentuk persegi**:\n\n■ → 1\n\n■ ■\n■ ■ → 4\n\n■ ■ ■\n■ ■ ■\n■ ■ ■ → 9\n\nJadi polanya **1, 4, 9, 16, 25, …** Coba tebak: kalau persegi 4 × 4, ada berapa kotak?',
    pending: unQuestion(4),
  }),
  selisih: () => ({
    reply: 'Perhatikan selisihnya: 1 → 4 → 9 → 16 → 25\nSelisih: **3, 5, 7, 9** (bertambah 2).\n\nKenapa? Saat persegi 2 × 2 membesar jadi 3 × 3, kita menambah satu **"huruf L"**: 2 kotak di samping, 2 di bawah, dan 1 di pojok = 5 kotak. Setiap kali persegi membesar, huruf L-nya bertambah 2 kotak.\n\nCoba kamu: berapa selisih antara U₆ dan U₅?',
    pending: diffQuestion(6),
  }),
  rumus: () => ({
    reply: 'Ayo temukan rumusnya sendiri! 🔍\n\n- n = 1 → 1\n- n = 2 → 4\n- n = 3 → 9\n- n = 4 → 16\n\nCoba amati: apa hubungan **n** dengan banyak kotaknya (**Uₙ**)?',
    pending: formulaQuestion(),
  }),
  konteks: () => ({
    reply: 'Pola persegi ada di sekitar kita, misalnya:\n- **Keramik** lantai berbentuk persegi\n- **Kursi** yang disusun persegi saat acara\n- **Barisan upacara** 5 × 5 siswa\n- **Papan catur** 8 × 8 = 64 kotak\n\nMau aku beri satu soal cerita?',
    chips: ['Soal cerita, dong', 'Beri aku soal latihan'],
  }),
}

/**
 * Balasan KUBI Mode Petunjuk.
 * @param {string} text  pesan siswa
 * @param {object|null} pending  pertanyaan aktif dari balasan sebelumnya
 * @returns {{reply: string, pending: object|null, chips: string[]}}
 */
export function localReply(text, pending = null, { name = '', rand = Math.random } = {}) {
  const t = normalize(text)
  // intent: answer | exercise | topic (ditangani pasti oleh Mode Petunjuk), weak | unknown (boleh diteruskan ke AI),
  // greet | thanks | empty
  const done = (r, intent = 'unknown') => ({ reply: r.reply, pending: r.pending ?? null, chips: r.chips || (r.pending ? CHIPS.pending : CHIPS.after), intent })

  if (!t) return done({ reply: 'Tulis pertanyaanmu dulu, ya 🙂', pending, chips: CHIPS.menu }, 'empty')

  // 1) Ada pertanyaan aktif → menyerah / minta petunjuk / jawab
  const idx = termIndex(t)
  const newQuestion = Boolean((idx && idx !== pending?.n) || sequenceIn(t) || has(t, QUIZ))
  if (pending?.kind === 'interpret' && newQuestion) pending = null
  if (pending?.kind === 'interpret') {
    const ok = t.includes(pending.unit) || /butuh|perlu|banyak|jumlah|ada/.test(t)
    return done({
      reply: ok
        ? `Betul! Angka itu berarti banyaknya ${pending.unit} yang dibutuhkan. Menghubungkan hasil hitungan dengan cerita itu penting. ⭐ Mau soal lagi?`
        : `Angka ${fmt(pending.answer)} itu menunjukkan **banyaknya ${pending.unit}** pada cerita tadi. Selalu cek lagi: apakah jawabanmu masuk akal di dalam cerita? Mau soal lagi?`,
      chips: CHIPS.after,
    }, 'answer')
  }
  if (pending && has(t, GIVE_UP)) return done({ reply: solutionReply(pending), chips: CHIPS.after }, 'answer')
  if (pending && has(t, HINT) && !newQuestion) {
    const h = hintReply(pending)
    return done({ reply: h._text, pending: h }, 'answer')
  }
  if (pending && !newQuestion) {
    const r = checkAnswer(pending, t, rand)
    if (r) return done(r, 'answer')
    if (!has(t, ['apa itu', 'rumus', 'selisih', 'kenapa', 'mengapa', 'contoh'])) {
      const h = hintReply(pending)
      const lead = pending.story && pending.hintIdx === 0 ? 'Bagus, kamu sudah membaca soalnya dengan teliti! ' : 'Coba jawab dengan angka, ya. '
      return done({ reply: lead + h._text, pending: h }, 'answer')
    }
  }

  // 2) Pertanyaan baru
  if (has(t, ['kenapa', 'mengapa', 'selisih']) && has(t, ['selisih', '3, 5, 7', '3,5,7', 'ganjil', 'bertambah'])) return done(TOPICS.selisih(), 'topic')
  const seq = sequenceIn(t)
  if (seq) {
    if (seq.every(isSquare) && seq.every((v, i) => i === 0 || Math.sqrt(v) === Math.sqrt(seq[i - 1]) + 1)) {
      return done({ reply: `Ini pola bilangan persegi: ${seq.map((v) => `${Math.sqrt(v)}²`).join(', ')}. Coba tebak suku berikutnya! Lihat dulu selisihnya, ya.`, pending: nextQuestion(seq) }, 'exercise')
    }
    const d = seq.slice(1).map((x, i) => x - seq[i])
    return done({ reply: `Selisih deret itu: ${d.join(', ')}. ${d.every((x) => x === d[0]) ? 'Selisihnya tetap, jadi ini **bukan** pola persegi (pada pola persegi selisihnya bertambah 2: 3, 5, 7, …).' : 'Ini bukan pola bilangan persegi berurutan.'} Coba bandingkan dengan 1, 4, 9, 16, …`, chips: CHIPS.menu }, 'exercise')
  }

  if (/ke\s*berapa|keberapa|termasuk|apakah\s+\d+|bilangan persegi\s*\?|\d+\s+(itu\s+)?(bilangan )?persegi/.test(t) && numbersIn(t).length) {
    const v = numbersIn(t).find((x) => x > 0)
    if (v && Number.isInteger(v)) {
      if (!isSquare(v)) {
        const r = Math.floor(Math.sqrt(v))
        return done({ reply: `${fmt(v)} **bukan** bilangan persegi, karena tidak ada bilangan bulat yang jika dikalikan dirinya sendiri hasilnya ${fmt(v)}. Lihat: ${r} × ${r} = ${fmt(sq(r))} dan ${r + 1} × ${r + 1} = ${fmt(sq(r + 1))}. Jadi ${fmt(v)} ada di antara suku ke-${r} dan ke-${r + 1}.`, chips: CHIPS.after }, 'exercise')
      }
      return done({ reply: `Pertanyaan bagus! ${whichQuestion(v).hints[0]}`, pending: { ...whichQuestion(v), hintIdx: 1 } }, 'exercise')
    }
  }

  const n = termIndex(t)
  if (n) {
    if (n > 1000) return done({ reply: 'Wah, besar sekali! Coba pakai n yang lebih kecil (sampai 1000), ya.', chips: CHIPS.menu }, 'exercise')
    const q = unQuestion(n)
    return done({ reply: `Ayo kita cari bersama! ${q.hints[0]}`, pending: { ...q, hintIdx: 1 } }, 'exercise')
  }

  if (has(t, STORY) && has(t, [...QUIZ, 'cerita'])) return done(storyProblem(rand), 'exercise')
  if (has(t, QUIZ)) return done(practiceProblem(rand), 'exercise')
  if (has(t, ['selisih', 'bertambah 2', '3, 5, 7', 'ganjil'])) return done(TOPICS.selisih(), 'topic')
  if (has(t, ['kenapa', 'mengapa'])) return done(TOPICS.selisih(), 'weak')
  if (has(t, ['rumus', 'n²', 'n^2', 'kuadrat', 'suku ke-n', 'suku ke n'])) return done(TOPICS.rumus(), 'topic')
  if (has(t, ['apa itu pola', 'pengertian', 'apa itu bilangan persegi'])) return done(TOPICS.pengertian(), 'topic')
  if (has(t, ['apa itu', 'maksud', 'arti', 'jelaskan', 'materi', 'persegi'])) return done(TOPICS.pengertian(), 'weak')
  if (has(t, STORY) || has(t, ['contoh'])) return done(TOPICS.konteks(), 'topic')

  if (/^(hai|halo|hello|hi|hei|pagi|siang|sore|malam|assalam)/.test(t)) {
    return done({ reply: `Halo${name ? `, ${name}` : ''}! 👋 Aku KUBI. Mau belajar apa hari ini? Pilih salah satu di bawah, atau tanya langsung, misalnya "suku ke-8 berapa?"`, chips: CHIPS.menu }, 'greet')
  }
  if (has(t, ['terima kasih', 'makasih', 'thanks', 'thx'])) {
    return done({ reply: 'Sama-sama! 😊 Senang belajar bersamamu. Mau lanjut latihan?', chips: CHIPS.after }, 'thanks')
  }

  return done({
    reply: 'Hmm, aku belum paham pertanyaanmu 🤔 Di mode petunjuk aku bisa membantu soal **pola bilangan persegi**, misalnya:\n- "Suku ke-8 berapa?"\n- "144 suku ke berapa?"\n- "Lanjutkan 4, 9, 16, 25"\n- "Kenapa selisihnya 3, 5, 7?"',
    chips: CHIPS.menu,
  }, 'unknown')
}
