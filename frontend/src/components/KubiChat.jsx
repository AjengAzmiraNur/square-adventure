import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MessageCircle, RotateCcw, SendHorizontal, Sparkles, WifiOff, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { askKubi, clearHistory, isKubiAiAvailable, loadChat, markKubiAiDown, MAX_INPUT, parseBlocks, parseInline, saveChat } from '../lib/kubi'
import { CHIPS, localReply } from '../lib/kubiLocal'
import { KubiFace } from './Kubi'

// Saat evaluasi akhir KUBI disembunyikan agar nilai benar-benar hasil kerja siswa.
const HIDDEN_ON = ['/app/evaluasi']
// Kegagalan Mode AI yang dialihkan ke Mode Petunjuk (server mati, AI belum aktif, sibuk, timeout).
const FALLBACK_STATUS = new Set([0, 404, 429, 502, 503, 504])
// Intent Mode Petunjuk yang boleh diteruskan ke Mode AI (pertanyaan bebas / kata kunci umum).
const AI_INTENTS = new Set(['unknown', 'weak'])

function Inline({ text }) {
  return parseInline(text).map((p, i) => (p.bold ? <strong key={i} className="font-extrabold text-navy">{p.text}</strong> : <Fragment key={i}>{p.text}</Fragment>))
}

/** Menampilkan jawaban KUBI dengan paragraf & daftar; tanpa HTML mentah. */
export function KubiMessage({ text }) {
  return (
    <div className="space-y-2">
      {parseBlocks(text).map((b, i) => {
        if (b.type === 'ol')
          return (
            <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5">
              {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
            </ol>
          )
        if (b.type === 'ul')
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
            </ul>
          )
        return (
          <p key={i} className="whitespace-pre-wrap">
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && '\n'}
                <Inline text={l} />
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export default function KubiChat() {
  const { profile } = useAuth()
  const location = useLocation()
  const online = useOnline()
  const userId = profile?.id
  const firstName = (profile?.full_name || '').split(' ')[0]

  const [open, setOpen] = useState(false)
  const [chat, setChat] = useState(() => loadChat(userId))
  const [mode, setMode] = useState('checking') // 'checking' | 'ai' | 'local'
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const abortRef = useRef(null)
  const { messages, pending } = chat

  // Riwayat milik pengguna yang sedang masuk saja.
  useEffect(() => {
    setChat(loadChat(userId))
    setError('')
  }, [userId])

  useEffect(() => () => abortRef.current?.abort(), [])

  // Cek Mode AI setiap kali panel dibuka (hasil disimpan sementara 60 detik).
  useEffect(() => {
    if (!open) return undefined
    let active = true
    isKubiAiAvailable().then((ok) => active && setMode(ok ? 'ai' : 'local'))
    setTimeout(() => inputRef.current?.focus(), 50)
    return () => {
      active = false
    }
  }, [open, online])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading, error, open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const commit = useCallback(
    (next) => {
      setChat(next)
      saveChat(userId, next.messages, next.pending)
    },
    [userId],
  )

  const answerLocally = useCallback(
    (history, currentPending, note = '', precomputed = null) => {
      const last = history[history.length - 1]?.content || ''
      const r = precomputed || localReply(last, currentPending, { name: firstName })
      const msg = { role: 'assistant', content: note ? `${note}\n\n${r.reply}` : r.reply, source: 'local', chips: r.chips }
      commit({ messages: [...history, msg], pending: r.pending })
    },
    [commit, firstName],
  )

  const send = useCallback(
    async (history, currentPending) => {
      abortRef.current?.abort()
      const ctrl = new AbortController()
      abortRef.current = ctrl
      setLoading(true)
      setError('')
      try {
        // Soal, pengecekan jawaban, dan topik inti SELALU dijawab Mode Petunjuk (hitungan pasti benar).
        // Mode AI hanya untuk pertanyaan bebas yang tidak dikenali Mode Petunjuk.
        const local = localReply(history[history.length - 1]?.content || '', currentPending, { name: firstName })
        if (mode !== 'ai' || !AI_INTENTS.has(local.intent)) {
          await wait(350) // jeda singkat agar terasa seperti percakapan
          if (ctrl.signal.aborted) return
          answerLocally(history, currentPending, '', local)
          return
        }
        const reply = await askKubi(history, { page: location.pathname, name: profile?.full_name, signal: ctrl.signal })
        commit({ messages: [...history, { role: 'assistant', content: reply, source: 'ai' }], pending: null })
      } catch (e) {
        if (e?.name === 'AbortError') return
        if (FALLBACK_STATUS.has(e?.status)) {
          if (e.status !== 429) {
            markKubiAiDown()
            setMode('local')
          }
          answerLocally(history, null, '(Mode AI sedang tidak tersedia, jadi KUBI menjawab dengan Mode Petunjuk.)')
          return
        }
        setError(e?.message || 'KUBI sedang mengalami kendala. Coba lagi, ya.')
      } finally {
        if (abortRef.current === ctrl) {
          abortRef.current = null
          setLoading(false)
        }
      }
    },
    [answerLocally, commit, firstName, location.pathname, mode, profile?.full_name],
  )

  const submit = (text) => {
    const content = (text ?? input).trim()
    if (!content || loading || mode === 'checking') return
    if (content.length > MAX_INPUT) {
      setError(`Pesanmu terlalu panjang. Ringkas menjadi paling banyak ${MAX_INPUT} karakter, ya.`)
      return
    }
    const history = [...messages, { role: 'user', content }]
    commit({ messages: history, pending })
    setInput('')
    send(history, pending)
  }

  const retry = () => {
    if (loading || messages[messages.length - 1]?.role !== 'user') return
    send(messages, pending)
  }

  const reset = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setLoading(false)
    setChat({ messages: [], pending: null })
    setError('')
    clearHistory(userId)
    inputRef.current?.focus()
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  if (!profile || HIDDEN_ON.some((p) => location.pathname.startsWith(p))) return null

  const faceMood = loading || mode === 'checking' ? 'think' : error ? 'encourage' : 'happy'
  const canRetry = error && messages[messages.length - 1]?.role === 'user'
  const lastMsg = messages[messages.length - 1]
  const chips = !loading && lastMsg?.role === 'assistant' ? lastMsg.chips || [] : []
  const modeLabel = mode === 'ai' ? 'Mode AI' : mode === 'local' ? 'Mode Petunjuk' : 'menyiapkan…'

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-royal py-1.5 pl-1.5 pr-4 font-display font-semibold text-white shadow-block transition hover:bg-blue-500 active:translate-y-[2px] lg:bottom-6 lg:right-6"
        aria-label="Buka obrolan dengan KUBI"
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-white">
          <KubiFace mood="happy" size={34} />
        </span>
        <span className="hidden sm:inline">Tanya KUBI</span>
        <MessageCircle size={18} className="sm:hidden" aria-hidden="true" />
      </button>
    )

  return (
    <section
      role="dialog"
      aria-label="Obrolan dengan KUBI"
      className="fixed inset-0 z-50 flex flex-col bg-snow text-ink animate-rise sm:inset-auto sm:bottom-24 sm:right-4 sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[400px] sm:overflow-hidden sm:rounded-2xl sm:shadow-soft lg:bottom-6 lg:right-6"
    >
      <header className="flex items-center gap-3 bg-navy px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white">
          <KubiFace mood={faceMood} size={34} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-2 font-display text-lg font-bold">
            KUBI
            <span className={`chip !py-0.5 ${mode === 'ai' ? 'bg-lilac text-navy' : 'bg-mint text-navy'}`}>
              {mode === 'ai' && <Sparkles size={12} aria-hidden="true" />} {modeLabel}
            </span>
          </p>
          <p className="truncate text-xs text-white/70">{loading ? 'sedang berpikir…' : 'Teman belajar pola bilangan persegi'}</p>
        </div>
        {messages.length > 0 && (
          <button onClick={reset} className="rounded-xl p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Mulai obrolan baru" title="Mulai obrolan baru">
            <RotateCcw size={20} />
          </button>
        )}
        <button onClick={() => setOpen(false)} className="rounded-xl p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Tutup obrolan KUBI">
          <X size={22} />
        </button>
      </header>

      {!online && (
        <p className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-900" role="status">
          <WifiOff size={16} /> Internet terputus. KUBI tetap bisa membantu dengan Mode Petunjuk.
        </p>
      )}

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="flex items-end gap-2">
              <KubiFace mood="happy" size={48} className="shrink-0" />
              <div className="rounded-2xl rounded-bl-sm border-2 border-sky/40 bg-white px-4 py-3 text-[15px] font-semibold leading-snug">
                Halo{firstName ? `, ${firstName}` : ''}! Aku KUBI 👋 Aku siap menemanimu belajar pola bilangan persegi. Mau tanya konsep, minta petunjuk, atau latihan soal?
              </div>
            </div>
            <ChipRow items={CHIPS.menu} onPick={submit} disabled={loading || mode === 'checking'} />
          </div>
        )}

        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-royal px-4 py-2.5 text-[15px] font-semibold text-white">{m.content}</p>
            </div>
          ) : (
            <div key={i} className="flex items-end gap-2">
              <KubiFace mood="happy" size={32} className="shrink-0" />
              <div className="max-w-[85%] break-words rounded-2xl rounded-bl-sm border-2 border-sky/40 bg-white px-4 py-2.5 text-[15px] leading-relaxed">
                <KubiMessage text={m.content} />
              </div>
            </div>
          ),
        )}

        {chips.length > 0 && <ChipRow items={chips} onPick={submit} disabled={loading} />}

        {loading && (
          <div className="flex items-end gap-2" role="status">
            <KubiFace mood="think" size={32} className="shrink-0" />
            <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border-2 border-sky/40 bg-white px-4 py-3">
              <span className="sr-only">KUBI sedang berpikir</span>
              {[0, 150, 300].map((d) => (
                <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-royal" style={{ animationDelay: `${d}ms` }} aria-hidden="true" />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-end gap-2" role="alert">
            <KubiFace mood="encourage" size={32} className="shrink-0" />
            <div className="max-w-[85%] rounded-2xl rounded-bl-sm border-2 border-red-200 bg-red-50 px-4 py-2.5 text-[15px] font-semibold text-red-800">
              <p>{error}</p>
              {canRetry && (
                <button onClick={retry} className="mt-1 text-sm font-extrabold underline">
                  Kirim ulang
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="border-t border-slate-200 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="kubi-input" className="sr-only">Tulis pertanyaan untuk KUBI</label>
          <textarea
            id="kubi-input"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={MAX_INPUT}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tulis pertanyaan atau jawabanmu…"
            className="max-h-32 min-h-[48px] flex-1 resize-none rounded-xl border-2 border-slate-300 px-3 py-2.5 text-[15px] font-semibold placeholder:font-normal placeholder:text-slate-400 focus:border-royal focus:outline-none focus:ring-4 focus:ring-sky/30"
            style={{ height: `${Math.min(128, 48 + Math.max(0, input.split('\n').length - 1) * 22)}px` }}
          />
          <button type="submit" disabled={loading || mode === 'checking' || !input.trim()} className="btn-primary h-12 w-12 shrink-0 !p-0" aria-label="Kirim pesan">
            <SendHorizontal size={20} />
          </button>
        </div>
        <p className="mt-1.5 flex justify-between gap-2 px-1 text-[11px] text-slate-500">
          <span>{mode === 'ai' ? 'KUBI (AI) bisa keliru. Cek lagi hitunganmu, ya.' : 'Mode Petunjuk: KUBI menjawab tanpa AI, gratis & bisa offline.'}</span>
          {input.length > MAX_INPUT - 200 && <span>{input.length}/{MAX_INPUT}</span>}
        </p>
      </form>
    </section>
  )
}

function ChipRow({ items, onPick, disabled }) {
  return (
    <div className="flex flex-wrap gap-2 pl-10">
      {items.map((s) => (
        <button key={s} onClick={() => onPick(s)} disabled={disabled} className="rounded-full border-2 border-royal/30 bg-white px-3 py-1.5 text-left text-sm font-bold text-royal hover:border-royal disabled:opacity-50">
          {s}
        </button>
      ))}
    </div>
  )
}
