import { describe, expect, it } from 'vitest'
import { localReply, normalize, sequenceIn, termIndex } from './kubiLocal'

const fixed = (v = 0) => () => v

/** Jalankan percakapan: setiap pesan memakai pending dari balasan sebelumnya. */
function chat(lines, rand = fixed(0)) {
  let pending = null
  return lines.map((text) => {
    const r = localReply(text, pending, { rand })
    pending = r.pending
    return r
  })
}

describe('pengurai pesan', () => {
  it('mengenali nomor suku dalam berbagai bentuk', () => {
    expect(termIndex(normalize('Suku ke-7 berapa?'))).toBe(7)
    expect(termIndex(normalize('berapa U12'))).toBe(12)
    expect(termIndex(normalize('U₁₅ itu berapa'))).toBe(15)
    expect(termIndex(normalize('suku ketujuh'))).toBe(7)
    expect(termIndex(normalize('aku 7 tahun'))).toBeNull()
  })
  it('mengenali deret dan angka ribuan', () => {
    expect(sequenceIn(normalize('lanjutkan 4, 9, 16, 25'))).toEqual([4, 9, 16, 25])
    expect(normalize('1.024')).toBe('1024')
  })
})

describe('bantuan bertahap untuk suku ke-n', () => {
  it('tidak langsung memberi jawaban akhir', () => {
    const [r] = chat(['Suku ke-8 berapa?'])
    expect(r.reply).toContain('8 × 8')
    expect(r.reply).not.toContain('64')
    expect(r.pending).toMatchObject({ kind: 'un', n: 8, answer: 64 })
  })

  it('jawaban benar diapresiasi dan pertanyaan selesai', () => {
    const [, r] = chat(['Suku ke-8 berapa?', 'jawabanku 64'])
    expect(r.reply).toMatch(/Tepat|Benar|benar/)
    expect(r.pending).toBeNull()
  })

  it('miskonsepsi n × 2 dikenali tanpa menyalahkan', () => {
    const [, r] = chat(['Suku ke-8 berapa?', '16'])
    expect(r.reply).toContain('8 × 2')
    expect(r.reply).not.toMatch(/salah besar|bodoh/i)
    expect(r.reply).not.toContain('64')
    expect(r.pending.attempts).toBe(1)
  })

  it('suku yang bergeser satu dikenali', () => {
    const [, r] = chat(['Suku ke-8 berapa?', '49'])
    expect(r.reply).toContain('suku ke-7')
  })

  it('setelah 3 kali salah, pembahasan lengkap diberikan', () => {
    const rs = chat(['Suku ke-8 berapa?', '10', '20', '30'])
    expect(rs[3].reply).toContain('8 × 8 = **64**')
    expect(rs[3].pending).toBeNull()
  })

  it('minta petunjuk dan menyerah', () => {
    const rs = chat(['Suku ke-9 berapa?', 'Minta petunjuk', 'Jelaskan lengkap'])
    expect(rs[1].reply).toContain('9 × 9')
    expect(rs[2].reply).toContain('**81**')
    expect(rs[2].pending).toBeNull()
  })
})

describe('soal cerita (literasi matematis)', () => {
  it('menuntun: konteks → n → hitung → interpretasi', () => {
    const rs = chat(['Soal cerita, dong'])
    const p = rs[0].pending
    expect(rs[0].reply).toMatch(/diketahui/)
    expect(p.story).toBe(true)
    let pending = p
    const step = (text) => {
      const r = localReply(text, pending, { rand: fixed(0) })
      pending = r.pending
      return r
    }
    expect(step('yang ditanya banyaknya kursi').reply).toMatch(/nilai \*\*n\*\*/)
    const r2 = step(String(p.n)) // siswa menyebut n → benar untuk langkah ini
    expect(r2.reply).toContain(`n = ${p.n}`)
    const r3 = step(String(p.answer))
    expect(r3.reply).toMatch(/arti angka/)
    expect(pending.kind).toBe('interpret')
    const r4 = step(`artinya dibutuhkan ${p.answer} ${p.unit}`)
    expect(r4.reply).toMatch(/Betul/)
    expect(r4.pending).toBeNull()
  })
})

describe('topik lain', () => {
  it('suku ke berapa & bukan bilangan persegi', () => {
    const [r] = chat(['144 suku ke berapa?'])
    expect(r.pending).toMatchObject({ kind: 'which', answer: 12 })
    const [, ok] = chat(['144 suku ke berapa?', '12'])
    expect(ok.reply).toContain('12 × 12')
    const [no] = chat(['apakah 50 bilangan persegi?'])
    expect(no.reply).toContain('**bukan**')
    expect(no.reply).toContain('7 × 7 = 49')
  })

  it('suku berikutnya dari deret', () => {
    const [r, a] = chat(['Lanjutkan 4, 9, 16, 25', '36'])
    expect(r.pending.answer).toBe(36)
    expect(a.reply).toMatch(/benar|Tepat/i)
  })

  it('deret bukan pola persegi', () => {
    const [r] = chat(['2, 4, 6, 8'])
    expect(r.reply).toContain('**bukan**')
  })

  it('selisih: tombol "Kenapa selisihnya 3, 5, 7?" tidak dibaca sebagai deret', () => {
    const [r, a] = chat(['Kenapa selisihnya 3, 5, 7?', '11'])
    expect(r.reply).toContain('huruf L')
    expect(a.reply).toMatch(/benar|Tepat/i)
  })

  it('menemukan rumus sendiri', () => {
    const [r, a] = chat(['Bagaimana rumusnya?', 'n x n'])
    expect(r.reply).not.toContain('n²')
    expect(a.reply).toContain('Uₙ = n²')
    const [, w] = chat(['Bagaimana rumusnya?', '2n'])
    expect(w.reply).toContain('n × 2')
  })

  it('di luar materi diarahkan kembali dengan ramah', () => {
    const [r] = chat(['siapa presiden pertama indonesia'])
    expect(r.reply).toContain('pola bilangan persegi')
    expect(r.chips.length).toBeGreaterThan(0)
  })

  it('semua soal latihan acak punya kunci yang benar', () => {
    for (let i = 0; i < 200; i++) {
      let s = i * 7919
      const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
      const { pending: p } = localReply('Beri aku soal latihan', null, { rand })
      if (p.kind === 'un') expect(p.answer).toBe(p.n * p.n)
      if (p.kind === 'which') expect(p.answer * p.answer).toBe(p.value)
      if (p.kind === 'next') expect(Math.sqrt(p.answer)).toBe(p.n)
    }
  })
})

describe('pembagian tugas Mode Petunjuk ↔ Mode AI', () => {
  it('soal, jawaban, dan topik inti tetap ditangani Mode Petunjuk', () => {
    expect(localReply('Suku ke-8 berapa?').intent).toBe('exercise')
    expect(localReply('Beri aku soal latihan', null, { rand: fixed(0) }).intent).toBe('exercise')
    expect(localReply('Kenapa selisihnya 3, 5, 7?').intent).toBe('topic')
    expect(localReply('Bagaimana rumusnya?').intent).toBe('topic')
    const [q] = chat(['Suku ke-8 berapa?'])
    expect(localReply('16', q.pending).intent).toBe('answer')
  })
  it('pertanyaan bebas diteruskan ke Mode AI', () => {
    expect(localReply('Kenapa disebut persegi, bukan kotak?').intent).toBe('weak')
    expect(localReply('Apa bedanya dengan pola bilangan segitiga?').intent).toBe('unknown')
  })
})
