import { describe, expect, it } from 'vitest'
import { parseBlocks, parseInline, prettyMath } from './kubi'

describe('format jawaban KUBI', () => {
  it('mengubah sisa LaTeX menjadi simbol biasa', () => {
    expect(prettyMath('\\(U_n = n^2\\)')).toBe('Uₙ = n²')
    expect(prettyMath('$7 \\times 7 = 49$')).toBe('7 × 7 = 49')
    expect(prettyMath('U_{12} = 144')).toBe('U₁₂ = 144')
  })

  it('memecah paragraf, daftar bernomor, dan daftar berpoin', () => {
    const blocks = parseBlocks('Halo!\nAyo mulai.\n\n1. Lihat polanya\n2. Hitung selisih\n\n- n = 3\n- U₃ = 9')
    expect(blocks.map((b) => b.type)).toEqual(['p', 'ol', 'ul'])
    expect(blocks[0].lines).toEqual(['Halo!', 'Ayo mulai.'])
    expect(blocks[1]).toMatchObject({ start: 1, items: ['Lihat polanya', 'Hitung selisih'] })
    expect(blocks[2].items).toEqual(['n = 3', 'U₃ = 9'])
  })

  it('menebalkan **kata kunci** tanpa HTML mentah', () => {
    expect(parseInline('Rumusnya **Uₙ = n²** ya <b>x</b>')).toEqual([
      { bold: false, text: 'Rumusnya ' },
      { bold: true, text: 'Uₙ = n²' },
      { bold: false, text: ' ya <b>x</b>' },
    ])
  })
})
