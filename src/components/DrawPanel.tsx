import { useEffect, useState, type CSSProperties } from 'react'
import {
  addExclusion,
  drawNames,
  fetchExclusions,
  fetchGroupMembers,
  getMyAssignment,
  removeExclusion,
} from '../lib/drawApi'
import type { Assignment, Exclusion, GroupMember, GroupStatus } from '../types/draw'

interface DrawPanelProps {
  groupId: string
  status: GroupStatus
  isOwner: boolean
  onStatusChange?: (nextStatus: GroupStatus) => void
}

const CONFETTI_COLORS = [
  '#ffe599',
  '#ff6b6b',
  '#74c69d',
  '#ffd166',
  '#ff99c8',
  '#a0c4ff',
  '#ffffff',
]

const CONFETTI_PIECES = Array.from({ length: 65 }, (_, i) => {
  const angle = (Math.PI * 2 * i) / 65 + (i % 5) * 0.08
  const dist = 160 + (i % 7) * 48
  return {
    id: i,
    x: `${Math.round(Math.cos(angle) * dist)}px`,
    y: `${Math.round(Math.sin(angle) * dist - 60)}px`,
    r: `${(i % 2 === 0 ? 1 : -1) * (180 + (i % 6) * 90)}deg`,
    c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    d: `${(i % 5) * 0.04}s`,
    w: i % 3 === 0 ? '12px' : '8px',
    h: i % 3 === 0 ? '16px' : '11px',
  }
})

function playRevealSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') void ctx.resume()
    const notes = [523.25, 659.25, 783.99]

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.08)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.35)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(ctx.currentTime + i * 0.08)
      osc.stop(ctx.currentTime + i * 0.08 + 0.36)
    })
  } catch {
    // Ses desteklenmiyorsa sessizce geç
  }
}

export function DrawPanel({ groupId, status, isOwner, onStatusChange }: DrawPanelProps) {
  const [members, setMembers] = useState<GroupMember[]>([])
  const [exclusions, setExclusions] = useState<Exclusion[]>([])
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [isGiftOpened, setIsGiftOpened] = useState(false)
  const [skipAnimation, setSkipAnimation] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showConfetti, setShowConfetti] = useState(false)
  const [animateResult, setAnimateResult] = useState(true)

  const [user1, setUser1] = useState('')
  const [user2, setUser2] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        if (status === 'lobby') {
          const memberList = await fetchGroupMembers(groupId)
          if (!active) return
          setMembers(memberList)
          if (isOwner) {
            const exclusionList = await fetchExclusions(groupId)
            if (!active) return
            setExclusions(exclusionList)
          }
          setError('')
        } else {
          const result = await getMyAssignment(groupId)
          if (!active) return
          setAssignment(result)
          setError('')
        }
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Veriler yüklenemedi.')
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [groupId, status, isOwner])

  const getMemberName = (userId: string) =>
    members.find((m) => m.user_id === userId)?.display_name ?? userId

  const handleAddExclusion = async () => {
    if (!user1 || !user2 || user1 === user2) {
      setError('Lütfen iki farklı grup üyesi seçin.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await addExclusion(groupId, user1, user2)
      setUser1('')
      setUser2('')
      const updated = await fetchExclusions(groupId)
      setExclusions(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yasaklı eşleştirme eklenemedi.')
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveExclusion = async (userA: string, userB: string) => {
    setLoading(true)
    setError('')
    try {
      await removeExclusion(groupId, userA, userB)
      const updated = await fetchExclusions(groupId)
      setExclusions(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yasaklı eşleştirme silinemedi.')
    } finally {
      setLoading(false)
    }
  }

  const handleDrawNames = async () => {
    setLoading(true)
    setError('')
    try {
      await drawNames(groupId)
      onStatusChange?.('drawn')
      const result = await getMyAssignment(groupId)
      setAssignment(result)
      setIsGiftOpened(skipAnimation)
      setAnimateResult(!skipAnimation)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Çekiliş başlatılamadı.')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenBox = (bypassAnimation = false) => {
    if (isGiftOpened) return
    setIsGiftOpened(true)

    const shouldSkip = bypassAnimation || skipAnimation
    setAnimateResult(!shouldSkip)
    if (soundEnabled && !shouldSkip) {
      playRevealSound()
    }
    if (!shouldSkip) {
      setShowConfetti(true)
      window.setTimeout(() => setShowConfetti(false), 1800)
    }
  }

  const topbar = (
    <div className="mb-4 flex items-center justify-between gap-2">
      <span className="rounded-full border border-amber-200/30 bg-red-900/40 px-3 py-1 text-xs font-bold text-amber-200">
        Yılbaşı Çekilişi
      </span>
      <button
        type="button"
        onClick={() => setSoundEnabled((prev) => !prev)}
        title="Ses efektlerini aç/kapat"
        className="rounded-full border border-white/25 bg-emerald-900/50 px-2.5 py-1 text-[11px] font-semibold text-[#fff8f0] hover:bg-emerald-800/70"
      >
        {soundEnabled ? 'Ses Açık' : 'Ses Kapalı'}
      </button>
    </div>
  )

  if (status === 'lobby') {
    return (
      <section className="w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-[#fff8f0] shadow-2xl">
        {topbar}
        <h2 className="mb-2 text-center text-2xl font-bold text-[#fff8f0]">Çekiliş Yönetimi</h2>
        <p className="mb-4 text-center text-sm text-[#fff8f0]/75">
          Grupta şu an <strong>{members.length}</strong> üye var. Çekiliş için en az 3 kişi gerekir.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {isOwner ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-[#091c15]/65 p-4">
              <h3 className="mb-3 text-sm font-semibold text-amber-200">
                Yasaklı Eşleştirmeler (İki Yönlü)
              </h3>
              <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={user1}
                  onChange={(e) => setUser1(e.target.value)}
                  className="rounded-lg border border-emerald-500/35 bg-[#143628] px-3 py-2 text-sm text-white"
                >
                  <option value="">1. üye seç</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
                <select
                  value={user2}
                  onChange={(e) => setUser2(e.target.value)}
                  className="rounded-lg border border-emerald-500/35 bg-[#143628] px-3 py-2 text-sm text-white"
                >
                  <option value="">2. üye seç</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleAddExclusion}
                className="w-full rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                Yasak Ekle
              </button>

              {exclusions.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {exclusions.map((ex) => (
                    <li
                      key={`${ex.user_a}-${ex.user_b}`}
                      className="flex items-center justify-between rounded-lg border border-red-700/30 bg-red-950/35 px-3 py-2 text-sm"
                    >
                      <span>
                        {getMemberName(ex.user_a)} ↔ {getMemberName(ex.user_b)}
                      </span>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleRemoveExclusion(ex.user_a, ex.user_b)}
                        className="text-xs font-semibold text-red-300 hover:text-red-200"
                      >
                        Kaldır
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="flex cursor-pointer items-center justify-center gap-2 text-xs text-emerald-100/90">
              <input
                type="checkbox"
                checked={skipAnimation}
                onChange={(e) => setSkipAnimation(e.target.checked)}
              />
              Animasyonsuz sonucu direkt göster
            </label>

            <button
              type="button"
              disabled={loading}
              onClick={handleDrawNames}
              className="w-full rounded-xl border border-amber-200/35 bg-gradient-to-r from-[#d62828] to-[#9b111e] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Çekiliş Yapılıyor...' : 'Çekilişi Başlat'}
            </button>
          </div>
        ) : (
          <p className="rounded-xl border border-emerald-500/25 bg-[#091c15]/60 p-4 text-center text-sm text-emerald-100/85">
            Grup sahibinin çekilişi başlatması bekleniyor.
          </p>
        )}
      </section>
    )
  }

  return (
    <section className="relative w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-center text-[#fff8f0] shadow-2xl">
      <style>{`
        @keyframes k06-wobble {
          0%, 100% { transform: rotate(0deg); }
          15% { transform: rotate(-4deg); }
          30% { transform: rotate(4deg); }
          45% { transform: rotate(-2deg); }
          60% { transform: rotate(0deg); }
        }
        @keyframes k06-popIn {
          from { opacity: 0; transform: scale(0.86) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes k06-confetti-burst {
          0% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(0deg); }
          100% { opacity: 0; transform: translate(calc(-50% + var(--cx)), calc(-50% + var(--cy))) scale(0.65) rotate(var(--cr)); }
        }
        .k06-gift-box {
          animation: k06-wobble 2.4s ease-in-out infinite;
          transition: transform 0.2s ease;
        }
        .k06-gift-box:hover {
          transform: scale(1.08);
        }
        .k06-result-stage {
          animation: k06-popIn 0.45s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .k06-confetti-piece {
          position: fixed;
          top: 50%;
          left: 50%;
          border-radius: 3px;
          pointer-events: none;
          z-index: 50;
          animation: k06-confetti-burst 1.5s cubic-bezier(0.16, 1, 0.3, 1) var(--cd) forwards;
        }
      `}</style>

      {showConfetti &&
        CONFETTI_PIECES.map((piece) => (
          <span
            key={piece.id}
            aria-hidden="true"
            className="k06-confetti-piece"
            style={
              {
                width: piece.w,
                height: piece.h,
                backgroundColor: piece.c,
                '--cx': piece.x,
                '--cy': piece.y,
                '--cr': piece.r,
                '--cd': piece.d,
              } as CSSProperties
            }
          />
        ))}

      {topbar}
      <h2 className="mb-2 text-2xl font-bold text-[#fff8f0]">
        {isGiftOpened ? 'Hediye Alacağın Kişi!' : 'Sürpriz Kutun Hazır'}
      </h2>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      {!assignment ? (
        <p className="text-sm text-emerald-100/80">Eşleşme bilgisi yükleniyor...</p>
      ) : !isGiftOpened ? (
        <div className="py-5 select-none">
          <div
            role="button"
            tabIndex={0}
            aria-label="Hediye kutusunu aç"
            onClick={() => handleOpenBox(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleOpenBox(false)
              }
            }}
            className="k06-gift-box relative mx-auto mb-5 h-[130px] w-[150px] cursor-pointer"
          >
            <div className="relative z-[2] -ml-[7px] h-[36px] w-[164px] rounded-lg bg-gradient-to-br from-[#b5171e] to-[#780000] shadow-lg">
              <div className="absolute -top-[18px] left-1/2 h-[22px] w-[48px] -translate-x-1/2 rounded-t-full border-[6px] border-b-0 border-[#f4c430]" />
            </div>
            <div className="relative -mt-[2px] h-[98px] w-[150px] overflow-hidden rounded-b-xl bg-gradient-to-br from-[#9b111e] to-[#590d14] shadow-2xl">
              <div className="absolute left-1/2 top-0 h-full w-[24px] -translate-x-1/2 bg-gradient-to-b from-[#ffe599] to-[#d4a017]" />
              <div className="absolute left-0 top-1/2 h-[20px] w-full -translate-y-1/2 bg-gradient-to-r from-[#d4a017] via-[#ffe599] to-[#d4a017]" />
            </div>
          </div>

          <p className="text-sm text-[#fff8f0]/85">Açmak için hediye kutusuna tıkla!</p>
          <button
            type="button"
            onClick={() => handleOpenBox(true)}
            className="mt-3 text-xs font-semibold text-amber-200 underline hover:text-amber-100"
          >
            Animasyonsuz doğrudan göster
          </button>
        </div>
      ) : (
        <div className={`${animateResult ? 'k06-result-stage ' : ''}mt-3 space-y-4 text-left`}>
          <div className="rounded-2xl border border-amber-200/40 bg-[#091c15]/75 p-4 text-center">
            <span className="block text-xs text-emerald-100/70">Hediye alacağın kişi</span>
            <strong className="mt-1 block text-3xl font-extrabold text-amber-200">
              {assignment.receiver_name}
            </strong>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-[#091c15]/65 p-4">
            <h3 className="mb-2 text-sm font-semibold text-emerald-300">İstedikleri</h3>
            {assignment.wanted.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#fff8f0]/90">
                {assignment.wanted.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-emerald-100/60">Henüz bir istek eklenmemiş.</p>
            )}
          </div>

          <div className="rounded-2xl border border-red-700/35 bg-[#091c15]/65 p-4">
            <h3 className="mb-2 text-sm font-semibold text-red-300">İstemedikleri</h3>
            {assignment.unwanted.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#fff8f0]/90">
                {assignment.unwanted.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-emerald-100/60">Henüz belirtilen bir madde yok.</p>
            )}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsGiftOpened(false)}
              className="rounded-xl border border-emerald-400/35 bg-emerald-900/50 px-4 py-2 text-xs font-semibold text-[#fff8f0] hover:bg-emerald-800/70"
            >
              Kutuyu Tekrar Kapat
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
