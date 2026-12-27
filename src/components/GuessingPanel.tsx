import { useEffect, useState } from 'react'
import {
  fetchGuessMembers,
  fetchGuessProgress,
  fetchMyGuess,
  fetchRevealResults,
  revealMatches,
  startGuessingPhase,
  submitGuess,
  type GuessProgress,
} from '../lib/guessingApi'
import type {
  GuessingGroupStatus,
  GuessMember,
  MyGuess,
  RevealResult,
} from '../types/guessing'

interface GuessingPanelProps {
  groupId: string
  currentUserId: string
  status: GuessingGroupStatus
  isOwner: boolean
  giftAt?: string
  onStatusChange?: (nextStatus: GuessingGroupStatus) => void
}

function getCountdownParts(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now())
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  const seconds = Math.floor((diff / 1000) % 60)
  return { diff, days, hours, minutes, seconds }
}

function GiftCountdown({ giftAt }: { giftAt: string }) {
  const [timeLeft, setTimeLeft] = useState(() => getCountdownParts(giftAt))

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(getCountdownParts(giftAt))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [giftAt])

  if (timeLeft.diff <= 0) {
    return (
      <div className="mb-4 rounded-2xl border border-amber-300/40 bg-amber-500/15 px-3.5 py-2.5 text-center text-xs font-semibold text-amber-200">
        Hediye günü geldi! Tahmin ve eşleşme açıklaması zamanı.
      </div>
    )
  }

  const units = [
    { label: 'Gün', value: timeLeft.days },
    { label: 'Saat', value: timeLeft.hours },
    { label: 'Dk', value: timeLeft.minutes },
    { label: 'Sn', value: timeLeft.seconds },
  ]

  return (
    <div className="mb-4 rounded-2xl border border-emerald-500/30 bg-[#091c15]/75 p-3">
      <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-amber-200/90">
        Hediye Gününe Geri Sayım
      </p>
      <div className="grid grid-cols-4 gap-2 text-center">
        {units.map((u) => (
          <div key={u.label} className="rounded-xl border border-emerald-700/40 bg-[#143628]/80 py-1.5">
            <div className="text-base font-bold text-[#fff8f0]">
              {String(u.value).padStart(2, '0')}
            </div>
            <div className="text-[10px] text-emerald-200/70">{u.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function GuessingPanel({
  groupId,
  currentUserId,
  status,
  isOwner,
  giftAt,
  onStatusChange,
}: GuessingPanelProps) {
  const [members, setMembers] = useState<GuessMember[]>([])
  const [myGuess, setMyGuess] = useState<MyGuess | null>(null)
  const [guessProgress, setGuessProgress] = useState<GuessProgress | null>(null)
  const [showRevealWarning, setShowRevealWarning] = useState(false)
  const [selectedGiverId, setSelectedGiverId] = useState('')
  const [results, setResults] = useState<RevealResult[]>([])
  const [revealCount, setRevealCount] = useState<number>(0)
  const [revealBatchStart, setRevealBatchStart] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        if (status === 'guessing') {
          const [memberList, guessRow, progress] = await Promise.all([
            fetchGuessMembers(groupId),
            fetchMyGuess(groupId),
            isOwner ? fetchGuessProgress(groupId) : Promise.resolve(null),
          ])
          if (!active) return
          setMembers(memberList)
          setMyGuess(guessRow)
          setGuessProgress(progress)
          setSelectedGiverId(guessRow?.guessed_giver_id ?? '')
          setShowRevealWarning(false)
          setError('')
        } else if (status === 'revealed') {
          const revealRows = await fetchRevealResults(groupId)
          if (!active) return
          setResults(revealRows)
          setRevealCount(0)
          setRevealBatchStart(0)
          setShowRevealWarning(false)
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

  useEffect(() => {
    if (status !== 'guessing' || !isOwner) return
    let active = true

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void fetchGuessProgress(groupId).then((progress) => {
        if (active && progress) setGuessProgress(progress)
      })
    }, 5000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [groupId, status, isOwner])

  const handleStartGuessing = async () => {
    setLoading(true)
    setError('')
    try {
      await startGuessingPhase(groupId)
      onStatusChange?.('guessing')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tahmin aşaması başlatılamadı.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitGuess = async () => {
    if (!selectedGiverId) {
      setError('Lütfen bir grup üyesi seçin.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const saved = await submitGuess(groupId, selectedGiverId)
      setMyGuess(saved)
      if (isOwner) {
        const progress = await fetchGuessProgress(groupId)
        if (progress) setGuessProgress(progress)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tahmin kaydedilemedi.')
    } finally {
      setLoading(false)
    }
  }

  const executeReveal = async () => {
    setLoading(true)
    setError('')
    setShowRevealWarning(false)
    try {
      await revealMatches(groupId)
      onStatusChange?.('revealed')
      const revealRows = await fetchRevealResults(groupId)
      setResults(revealRows)
      setRevealCount(0)
      setRevealBatchStart(0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eşleşmeler açıklanamadı.')
    } finally {
      setLoading(false)
    }
  }

  const handleRevealClick = async () => {
    setError('')
    const latestProgress = await fetchGuessProgress(groupId)
    if (latestProgress) {
      setGuessProgress(latestProgress)
      const missing = Math.max(0, latestProgress.total_members - latestProgress.submitted_count)
      if (missing > 0) {
        setShowRevealWarning(true)
        return
      }
      await executeReveal()
      return
    }
    setShowRevealWarning(true)
  }

  const handleRevealNext = () => {
    setRevealBatchStart(revealCount)
    setRevealCount((c) => Math.min(results.length, c + 1))
  }

  const handleRevealAll = () => {
    setRevealBatchStart(revealCount)
    setRevealCount(results.length)
  }

  const handleResetReveal = () => {
    setRevealBatchStart(0)
    setRevealCount(0)
  }

  const candidates = members.filter((m) => m.user_id !== currentUserId)
  const winners = results.filter((r) => r.is_correct)
  const guessedIds = new Set(results.map((r) => r.guessed_giver_id).filter(Boolean))
  const mysteryGivers = results.filter((r) => !guessedIds.has(r.actual_giver_id))
  const visibleResults = results.slice(0, revealCount)
  const isAllRevealed = results.length > 0 && revealCount >= results.length
  const missingCount = guessProgress
    ? Math.max(0, guessProgress.total_members - guessProgress.submitted_count)
    : null

  if (status === 'lobby') {
    return null
  }

  const topbar = (label: string) => (
    <div className="mb-4 flex items-center justify-between gap-2">
      <span className="rounded-full border border-amber-200/30 bg-red-900/40 px-3 py-1 text-xs font-bold text-amber-200">
        Tahmin Oyunu
      </span>
      <span className="rounded-full border border-emerald-400/35 bg-emerald-900/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
        {label}
      </span>
    </div>
  )

  if (status === 'drawn') {
    return (
      <section className="w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-[#fff8f0] shadow-2xl">
        {topbar('Beklemede')}
        <h2 className="mb-2 text-center text-2xl font-bold text-[#fff8f0]">
          Hediye Günü Tahmin Oyunu
        </h2>
        <p className="mb-4 text-center text-sm text-emerald-100/80">
          Tahmin aşaması hediye günü geldiğinde sunucu saatine göre grup sahibi tarafından başlatılır.
        </p>
        {giftAt && <GiftCountdown giftAt={giftAt} />}
        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
        {isOwner ? (
          <button
            type="button"
            disabled={loading}
            onClick={handleStartGuessing}
            className="w-full rounded-xl border border-amber-200/35 bg-gradient-to-r from-[#d62828] to-[#9b111e] px-4 py-3 text-sm font-bold text-[#fff8f0] shadow-lg transition hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Başlatılıyor...' : 'Tahmin Aşamasını Başlat'}
          </button>
        ) : (
          <p className="rounded-xl border border-emerald-500/25 bg-[#091c15]/60 p-3 text-center text-xs text-emerald-100/70">
            Grup sahibinin tahmin aşamasını başlatması bekleniyor.
          </p>
        )}
      </section>
    )
  }

  if (status === 'guessing') {
    return (
      <section className="w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-[#fff8f0] shadow-2xl">
        {topbar('Tahminler Açık')}
        <h2 className="mb-1 text-center text-2xl font-bold text-[#fff8f0]">
          Sence Hediyeni Kim Aldı?
        </h2>
        <p className="mb-4 text-center text-xs text-emerald-100/75">
          Sonuçlar açıklanana kadar diğer tahminler ve gerçek eşleşmeler gizli tutulur.
        </p>
        {giftAt && <GiftCountdown giftAt={giftAt} />}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#091c15]/70 p-4">
          <select
            value={selectedGiverId}
            onChange={(e) => setSelectedGiverId(e.target.value)}
            className="w-full rounded-lg border border-emerald-500/35 bg-[#143628] px-3 py-2.5 text-sm text-[#fff8f0] focus:border-amber-200 focus:outline-none"
          >
            <option value="">Bir grup üyesi seç...</option>
            {candidates.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.display_name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={handleSubmitGuess}
            className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-[#fff8f0] shadow hover:bg-emerald-600 disabled:opacity-50"
          >
            {loading
              ? 'Kaydediliyor...'
              : myGuess
                ? 'Tahminimi Güncelle'
                : 'Tahminimi Kaydet'}
          </button>

          {myGuess && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
              Tahminin kaydedildi:{' '}
              <strong>
                {members.find((m) => m.user_id === myGuess.guessed_giver_id)
                  ?.display_name ?? 'Seçilen üye'}
              </strong>
            </p>
          )}
        </div>

        {isOwner && (
          <div className="mt-5 space-y-3 border-t border-emerald-500/25 pt-4">
            {guessProgress && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-[#091c15]/70 px-3 py-2 text-xs">
                <span className="text-emerald-100/80">Tahmin İlerlemesi</span>
                <span className="font-semibold text-amber-200">
                  {guessProgress.submitted_count} / {guessProgress.total_members} üye
                </span>
              </div>
            )}

            {showRevealWarning ? (
              <div className="space-y-3 rounded-2xl border border-amber-400/45 bg-amber-950/50 p-3.5 text-xs text-amber-100">
                <p className="font-semibold text-amber-200">
                  {missingCount !== null && missingCount > 0
                    ? `Uyarı: ${missingCount} üye henüz tahminini tamamlamadı (${guessProgress?.submitted_count}/${guessProgress?.total_members}).`
                    : `Uyarı: ${!myGuess ? 'Sen dahil ' : ''}bazı üyeler henüz tahminini tamamlamamış olabilir.`}
                </p>
                <p className="text-amber-100/80">
                  Sonuçları şimdi açıklarsan tahminler kalıcı olarak kilitlenecek. Yine de devam etmek istiyor musun?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => setShowRevealWarning(false)}
                    className="flex-1 rounded-xl border border-emerald-500/35 bg-[#091c15]/80 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-[#143628]"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={executeReveal}
                    className="flex-1 rounded-xl border border-amber-200/35 bg-gradient-to-r from-[#d62828] to-[#9b111e] px-3 py-2 text-xs font-bold text-[#fff8f0] hover:opacity-95 disabled:opacity-50"
                  >
                    {loading ? 'Açıklanıyor...' : 'Yine de Açıkla'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={handleRevealClick}
                className="w-full rounded-xl border border-amber-200/35 bg-gradient-to-r from-[#d62828] to-[#9b111e] px-4 py-3 text-sm font-bold text-[#fff8f0] shadow-lg transition hover:opacity-95 disabled:opacity-50"
              >
                {loading ? 'Açıklanıyor...' : 'Tahminleri Kilitle ve Eşleşmeleri Açıkla'}
              </button>
            )}
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-[#fff8f0] shadow-2xl">
      <style>{`
        @keyframes revealCardIn {
          0% {
            opacity: 0;
            transform: translateY(14px) scale(0.96);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .reveal-card-animate {
          opacity: 0;
          animation: revealCardIn 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {topbar('Sonuçlar Açıklandı')}
      <h2 className="mb-4 text-center text-2xl font-bold text-[#fff8f0]">
        Eşleşmeler ve Tahmin Sonuçları
      </h2>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      {isAllRevealed ? (
        <div className="reveal-card-animate mb-4 space-y-2 rounded-2xl border border-amber-200/40 bg-[#091c15]/75 p-3.5 text-sm">
          <div>
            <span className="font-semibold text-amber-200">
              Doğru Tahmin Edenler ({winners.length}):
            </span>{' '}
            {winners.length > 0 ? (
              <span className="text-emerald-200">
                {winners.map((w) => w.receiver_name).join(', ')}
              </span>
            ) : (
              <span className="text-emerald-100/70">Bu yıl kimse doğru tahmin edemedi.</span>
            )}
          </div>
          {winners.length > 0 && (
            <p className="text-xs text-amber-200/90">
              Ödül · Yılın Dedektifi: {winners.map((w) => w.receiver_name).join(', ')}
            </p>
          )}
          {mysteryGivers.length > 0 && (
            <p className="text-xs text-emerald-200/85">
              Ödül · Gizli Noel Baba (Kimsenin tahmin edemediği):{' '}
              {mysteryGivers.map((m) => m.actual_giver_name).join(', ')}
            </p>
          )}
        </div>
      ) : results.length > 0 ? (
        <div className="mb-4 rounded-2xl border border-amber-200/30 bg-[#091c15]/70 p-4 text-center">
          <p className="text-sm font-semibold text-amber-200">
            {revealCount === 0
              ? 'Eşleşmeler hazır! Heyecanı bozmamak için sonuçlar gizli.'
              : `${revealCount} / ${results.length} eşleşme açıldı`}
          </p>
          <p className="mt-1 text-xs text-emerald-100/70">
            Tek tek açarak ilerleyebilir ya da tüm sonuçları doğrudan görebilirsin.
          </p>
        </div>
      ) : null}

      {results.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          {!isAllRevealed ? (
            <>
              <button
                type="button"
                onClick={handleRevealNext}
                className="rounded-xl border border-amber-200/35 bg-gradient-to-r from-[#d62828] to-[#9b111e] px-4 py-2 text-xs font-bold text-[#fff8f0] shadow transition hover:opacity-95"
              >
                {revealCount === 0
                  ? `İlk Eşleşmeyi Aç (0/${results.length})`
                  : `Sıradakini Aç (${revealCount}/${results.length})`}
              </button>
              <button
                type="button"
                onClick={handleRevealAll}
                className="rounded-xl border border-emerald-400/40 bg-emerald-900/50 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-800/60"
              >
                Tümünü Göster
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleResetReveal}
              className="rounded-lg border border-amber-200/30 bg-[#091c15]/80 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-[#143628]"
            >
              Baştan Sırayla Aç
            </button>
          )}
        </div>
      )}

      {visibleResults.length > 0 && (
        <ul className="space-y-2.5">
          {visibleResults.map((r, index) => (
            <li
              key={r.receiver_id}
              style={{
                animationDelay: `${Math.max(0, index - revealBatchStart) * 80}ms`,
              }}
              className="reveal-card-animate rounded-2xl border border-emerald-500/25 bg-[#091c15]/65 p-3.5 text-sm shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#fff8f0]">
                  <strong className="text-amber-100">{r.actual_giver_name}</strong> →{' '}
                  <strong className="text-amber-100">{r.receiver_name}</strong>
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    r.is_correct
                      ? 'bg-emerald-700 text-[#fff8f0]'
                      : 'border border-red-700/40 bg-red-950/50 text-red-200'
                  }`}
                >
                  {r.is_correct ? 'Doğru Bildi' : 'Bilemedi'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-emerald-100/65">
                {r.receiver_name}&apos;in tahmini:{' '}
                {r.guessed_giver_name ?? 'Tahmin yapmadı'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
