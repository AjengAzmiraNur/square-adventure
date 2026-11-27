// Chatbot KUBI: aplikasi (laptop, GitHub Pages, HP) → backend /api/kubi/chat (Render) → Groq.
// API key Groq TIDAK pernah berada di frontend — hanya di backend/.env atau Environment Render.
import { supabase } from './supabase'
import { API_URL, ApiError } from './api'
import { isGuestMode } from './mode'

const HISTORY_PREFIX = 'square-adventure:kubi-chat:'
export const MAX_STORED = 40
export const MAX_INPUT = 1200

export const historyKey = (userId) => `${HISTORY_PREFIX}${userId || 'anon'}`

const validMessage = (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'

/** Riwayat percakapan per pengguna, disimpan di perangkat ini (format lama juga dibaca). */
export function loadHistory(userId) {
  try {
    const raw = JSON.parse(localStorage.getItem(historyKey(userId)) || '[]')
    const list = Array.isArray(raw) ? raw : raw?.messages
    return Array.isArray(list) ? list.filter(validMessage).map(({ role, content }) => ({ role, content })) : []
  } catch {
    return []
  }
}

export function saveHistory(userId, messages) {
  try {
    localStorage.setItem(historyKey(userId), JSON.stringify(messages.slice(-MAX_STORED)))
  } catch {
    /* penyimpanan penuh / diblokir: riwayat hanya bertahan selama halaman terbuka */
  }
}

let lastReady = 0

/**
 * Cek & "bangunkan" server KUBI. Server gratis Render tidur saat tidak dipakai, jadi
 * pemanggilan pertama bisa butuh ±1 menit.
 * @returns {Promise<'ready'|'off'|'down'|'nourl'|'offline'>}
 */
export async function checkKubi({ timeoutMs = 90_000 } = {}) {
  if (!API_URL) return 'nourl'
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  if (Date.now() - lastReady < 5 * 60_000) return 'ready'
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = setTimeout(() => ctrl?.abort(), timeoutMs)
  try {
    const res = await fetch(`${API_URL}/api/health`, { signal: ctrl?.signal })
    const data = res.ok ? await res.json() : null
    if (data?.kubi === true) {
      lastReady = Date.now()
      return 'ready'
    }
    return data ? 'off' : 'down'
  } catch {
    return 'down'
  } finally {
    clearTimeout(timer)
  }
}

export function clearHistory(userId) {
  try {
    localStorage.removeItem(historyKey(userId))
  } catch {
    /* abaikan */
  }
}

/** Kirim percakapan ke KUBI. messages: [{role:'user'|'assistant', content}] */
export async function askKubi(messages, { page, name, signal } = {}) {
  if (!API_URL) {
    throw new ApiError('KUBI belum terhubung ke server. Atur alamat backend di "Pengaturan Server" pada halaman masuk.', 0)
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('Sepertinya internetmu terputus. Sambungkan lagi, lalu kirim ulang pertanyaanmu, ya.', 0)
  }
  const headers = { 'Content-Type': 'application/json' }
  if (!isGuestMode() && supabase) {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) throw new ApiError('Sesi berakhir. Silakan masuk kembali.', 401)
    headers.Authorization = `Bearer ${token}`
  }
  const body = {
    messages: messages
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.error && m.content?.trim())
      .slice(-12)
      .map(({ role, content }) => ({ role, content })),
    page,
    name: isGuestMode() ? name : undefined,
  }
  let res
  try {
    res = await fetch(`${API_URL}/api/kubi/chat`, { method: 'POST', headers, body: JSON.stringify(body), signal })
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw new ApiError('KUBI tidak dapat dihubungi. Periksa koneksi internet atau pastikan server berjalan.', 0)
  }
  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    let message = data?.detail
    if (Array.isArray(message)) message = 'Pesanmu belum bisa dikirim. Coba tulis ulang, ya.'
    if (res.status === 404) message = 'Server belum mendukung KUBI. Perbarui backend ke versi terbaru.'
    throw new ApiError(message || `KUBI sedang mengalami kendala (${res.status}).`, res.status)
  }
  const reply = typeof data?.reply === 'string' ? data.reply.trim() : ''
  if (!reply) throw new ApiError('KUBI belum menemukan jawaban. Coba tanyakan lagi dengan cara lain, ya.', 502)
  return reply
}

// ---------- Format jawaban (tanpa HTML mentah, aman dari XSS) ----------

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', n: 'ₙ', '+': '₊', '-': '₋' }

/** Ubah sisa notasi LaTeX/ASCII yang mungkin muncul menjadi simbol yang mudah dibaca siswa. */
export function prettyMath(text) {
  return String(text)
    .replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, '')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\^\{?(\d)\}?/g, (_, d) => SUP[d])
    .replace(/\bU_\{?([0-9n+-]{1,4})\}?/g, (_, s) => 'U' + [...s].map((c) => SUB[c] ?? c).join(''))
}

/** Pecah teks menjadi blok: paragraf, daftar bernomor, daftar berpoin. */
export function parseBlocks(text) {
  const lines = prettyMath(text).replace(/\r/g, '').split('\n')
  const blocks = []
  let cur = null
  const push = () => {
    if (cur) blocks.push(cur)
    cur = null
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    const ol = line.match(/^\s*(\d+)[.)]\s+(.*)$/)
    const ul = line.match(/^\s*[-*•]\s+(.*)$/)
    if (!line.trim()) {
      push()
    } else if (ol) {
      if (cur?.type !== 'ol') push()
      cur = cur || { type: 'ol', start: Number(ol[1]), items: [] }
      cur.items.push(ol[2])
    } else if (ul) {
      if (cur?.type !== 'ul') push()
      cur = cur || { type: 'ul', items: [] }
      cur.items.push(ul[1])
    } else {
      const clean = line.replace(/^#{1,6}\s+/, '')
      if (cur?.type !== 'p') push()
      cur = cur || { type: 'p', lines: [] }
      cur.lines.push(clean)
    }
  }
  push()
  return blocks
}

/** Pecah satu baris menjadi potongan biasa/tebal berdasarkan **...**. */
export function parseInline(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (/^\*\*[^*]+\*\*$/.test(part) ? { bold: true, text: part.slice(2, -2) } : { bold: false, text: part.replace(/`/g, '') }))
}
