import { useEffect, useState } from 'react'
import {
  fetchGuessMembers,
  fetchMyGuess,
  fetchRevealResults,
  revealMatches,
  startGuessingPhase,
  submitGuess,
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
  onStatusChange?: (nextStatus: GuessingGroupStatus) => void
}

export function GuessingPanel({
  groupId,
  currentUserId,
  status,
  isOwner,
  onStatusChange,
}: GuessingPanelProps) {
  const [members, setMembers] = useState<GuessMember[]>([])
  const [myGuess, setMyGuess] = useState<MyGuess | null>(null)
  const [selectedGiverId, setSelectedGiverId] = useState('')
  const [results, setResults] = useState<RevealResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        if (status === 'guessing') {
          const [memberList, guessRow] = await Promise.all([
            fetchGuessMembers(groupId),
            fetchMyGuess(groupId),
          ])
          if (!active) return
          setMembers(memberList)
          setMyGuess(guessRow)
          setSelectedGiverId(guessRow?.guessed_giver_id ?? '')
          setError('')
        } else if (status === 'revealed') {
          const revealRows = await fetchRevealResults(groupId)
          if (!active) return
          setResults(revealRows)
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
  }, [groupId, status])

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tahmin kaydedilemedi.')
    } finally {
      setLoading(false)
    }
  }

  const handleReveal = async () => {
    setLoading(true)
    setError('')
    try {
      await revealMatches(groupId)
      onStatusChange?.('revealed')
      const revealRows = await fetchRevealResults(groupId)
      setResults(revealRows)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eşleşmeler açıklanamadı.')
    } finally {
      setLoading(false)
    }
  }

  const candidates = members.filter((m) => m.user_id !== currentUserId)
  const winners = results.filter((r) => r.is_correct)

  if (status === 'lobby') {
    return null
  }

  if (status === 'drawn') {
    return (
      <section className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900/85 p-6 text-white shadow-xl">
        <h2 className="text-xl font-bold text-amber-200 mb-2">Hediye Günü Tahmin Oyunu</h2>
        <p className="text-sm text-slate-300 mb-4">
          Tahmin aşaması hediye günü geldiğinde sunucu saatine göre grup sahibi tarafından başlatılır.
        </p>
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
            className="w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'Başlatılıyor...' : 'Tahmin Aşamasını Başlat'}
          </button>
        ) : (
          <p className="text-xs text-slate-400">
            Grup sahibinin tahmin aşamasını başlatması bekleniyor.
          </p>
        )}
      </section>
    )
  }

  if (status === 'guessing') {
    return (
      <section className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-slate-900/85 p-6 text-white shadow-xl">
        <h2 className="text-xl font-bold text-amber-200 mb-1">Sence Hediyeni Kim Aldı?</h2>
        <p className="text-xs text-slate-400 mb-4">
          Sonuçlar açıklanana kadar diğer tahminler ve gerçek eşleşmeler gizli tutulur.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <select
            value={selectedGiverId}
            onChange={(e) => setSelectedGiverId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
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
            className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {loading
              ? 'Kaydediliyor...'
              : myGuess
                ? 'Tahminimi Güncelle'
                : 'Tahminimi Kaydet'}
          </button>

          {myGuess && (
            <p className="rounded-lg bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200">
              Tahminin kaydedildi:{' '}
              <strong>
                {members.find((m) => m.user_id === myGuess.guessed_giver_id)
                  ?.display_name ?? 'Seçilen üye'}
              </strong>
            </p>
          )}
        </div>

        {isOwner && (
          <div className="mt-5 border-t border-slate-700 pt-4">
            <button
              type="button"
              disabled={loading}
              onClick={handleReveal}
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {loading ? 'Açıklanıyor...' : 'Tahminleri Kilitle ve Eşleşmeleri Açıkla'}
            </button>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="w-full max-w-lg rounded-2xl border border-emerald-700/60 bg-slate-900/85 p-6 text-white shadow-xl">
      <h2 className="text-xl font-bold text-amber-200 mb-2">Eşleşmeler ve Tahmin Sonuçları</h2>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-sm">
        <span className="font-semibold text-amber-200">
          Doğru Tahmin Edenler ({winners.length}):
        </span>{' '}
        {winners.length > 0 ? (
          <span className="text-emerald-200">
            {winners.map((w) => w.receiver_name).join(', ')}
          </span>
        ) : (
          <span className="text-slate-300">Bu yıl kimse doğru tahmin edemedi.</span>
        )}
      </div>

      <ul className="space-y-2.5">
        {results.map((r) => (
          <li
            key={r.receiver_id}
            className="rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm"
          >
            <div className="flex items-center justify-between">
              <span>
                <strong>{r.actual_giver_name}</strong> → <strong>{r.receiver_name}</strong>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  r.is_correct
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {r.is_correct ? 'Doğru Bildi' : 'Bilemedi'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {r.receiver_name}&apos;in tahmini:{' '}
              {r.guessed_giver_name ?? 'Tahmin yapmadı'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
