import { useEffect, useState } from 'react'
import {
  fetchGroupGiftProgress,
  fetchMyGiftStatus,
  updateMyGiftStatus,
} from '../lib/giftStatusApi'
import {
  GIFT_STATE_OPTIONS,
  type GiftState,
  type GroupGiftProgress,
} from '../types/giftStatus'

interface GiftProgressPanelProps {
  groupId: string
}

export function GiftProgressPanel({ groupId }: GiftProgressPanelProps) {
  const [myState, setMyState] = useState<GiftState>('not_selected')
  const [progress, setProgress] = useState<GroupGiftProgress>({
    total_members: 0,
    wrapped_count: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        const [statusRes, progressRes] = await Promise.all([
          fetchMyGiftStatus(groupId),
          fetchGroupGiftProgress(groupId),
        ])
        if (!active) return
        setMyState(statusRes.state)
        setProgress(progressRes)
        setError('')
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Hazırlık durumu yüklenemedi.')
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [groupId])

  const handleStateChange = async (nextState: GiftState) => {
    if (nextState === myState) return
    setLoading(true)
    setError('')
    try {
      const updated = await updateMyGiftStatus(groupId, nextState)
      setMyState(updated.state)
      const latestProgress = await fetchGroupGiftProgress(groupId)
      setProgress(latestProgress)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Durum güncellenemedi.')
    } finally {
      setLoading(false)
    }
  }

  const ratio =
    progress.total_members > 0
      ? Math.min(100, Math.round((progress.wrapped_count / progress.total_members) * 100))
      : 0

  return (
    <section className="w-full max-w-lg rounded-2xl border border-emerald-800/60 bg-slate-900/85 p-6 text-white shadow-xl">
      <h2 className="text-xl font-bold text-amber-200 mb-1">Hediye Hazırlık Durumu</h2>
      <p className="text-xs text-slate-400 mb-4">
        Bireysel aşamalar gizlidir; ağaç yalnızca paketlenen hediyelerin toplu ilerlemesini gösterir.
      </p>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="mb-5 rounded-xl border border-emerald-900/70 bg-slate-950/60 p-4 text-center">
        <div className="mb-2 text-5xl" aria-hidden="true">
          {ratio === 100 && progress.total_members > 0 ? '🎄✨' : '🎄'}
        </div>
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
          <span>Paketlenen hediye</span>
          <strong className="text-emerald-300">
            {progress.wrapped_count} / {progress.total_members} (%{ratio})
          </strong>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-amber-400 to-red-500 transition-all duration-500"
            style={{ width: `${ratio}%` }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-amber-100 mb-2">Benim Durumum</h3>
        {GIFT_STATE_OPTIONS.map((opt) => {
          const isActive = myState === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              disabled={loading}
              onClick={() => handleStateChange(opt.value)}
              className={`w-full rounded-xl border px-4 py-3 text-left transition disabled:opacity-50 ${
                isActive
                  ? 'border-amber-300/70 bg-emerald-950/60 text-white'
                  : 'border-slate-700 bg-slate-950/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{opt.label}</span>
                {isActive && (
                  <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                    Seçili
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{opt.description}</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
