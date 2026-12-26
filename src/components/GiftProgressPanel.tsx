import { useEffect, useState, type CSSProperties } from 'react'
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

const TREE_LIGHTS = [
  { id: 1, top: '24%', left: '50%', color: '#ffe599' },
  { id: 2, top: '41%', left: '39%', color: '#ff6b6b' },
  { id: 3, top: '43%', left: '61%', color: '#74c69d' },
  { id: 4, top: '61%', left: '31%', color: '#ffd166' },
  { id: 5, top: '63%', left: '52%', color: '#ff99c8' },
  { id: 6, top: '61%', left: '70%', color: '#a0c4ff' },
]

export function GiftProgressPanel({ groupId }: GiftProgressPanelProps) {
  const [myState, setMyState] = useState<GiftState>('not_selected')
  const [progress, setProgress] = useState<GroupGiftProgress>({
    total_members: 0,
    wrapped_count: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    let active = true

    const loadInitial = async () => {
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

    const refreshProgress = async () => {
      try {
        const latestProgress = await fetchGroupGiftProgress(groupId)
        if (!active) return
        setProgress(latestProgress)
      } catch {
        // Arka plan yenileme hatasını sessiz geç
      }
    }

    void loadInitial()
    const timer = window.setInterval(() => {
      void refreshProgress()
    }, 15000)

    return () => {
      active = false
      window.clearInterval(timer)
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
      setJustSaved(true)
      window.setTimeout(() => setJustSaved(false), 1800)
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
  const allReady = progress.total_members > 0 && progress.wrapped_count >= progress.total_members
  const litLightsCount =
    progress.total_members > 0
      ? Math.min(
          TREE_LIGHTS.length,
          Math.round((progress.wrapped_count / progress.total_members) * TREE_LIGHTS.length),
        )
      : 0

  return (
    <section className="w-full max-w-lg rounded-3xl border border-red-800/50 bg-[#102a20]/90 p-6 text-[#fff8f0] shadow-2xl">
      <style>{`
        .k08-tree-light.on {
          background: var(--light-color);
          box-shadow: 0 0 10px 3px var(--light-color), 0 0 20px 6px rgba(255, 229, 153, 0.28);
          animation: k08-twinkle 1.8s infinite alternate ease-in-out;
        }
        @keyframes k08-twinkle {
          from { transform: translate(-50%, -50%) scale(0.95); opacity: 0.85; }
          to { transform: translate(-50%, -50%) scale(1.12); opacity: 1; }
        }
      `}</style>

      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="rounded-full border border-amber-200/30 bg-red-900/40 px-3 py-1 text-xs font-bold text-amber-200">
          GDG İKÇÜ Yılbaşı Çekilişi
        </span>
        <span className="rounded-full border border-emerald-400/35 bg-emerald-900/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
          🔒 Bireysel Durum Gizli
        </span>
      </div>

      <h2 className="mb-1 text-center text-2xl font-bold text-[#fff8f0]">
        Hediye Takibi &amp; Yılbaşı Ağacı
      </h2>
      <p className="mb-4 text-center text-xs leading-relaxed text-[#fff8f0]/75">
        Kendi hazırlık durumunu güncelle. Hediyeni <strong>Paketledim</strong> olarak
        işaretlediğinde ağaçtaki ışıklar kademeli olarak yanar.
      </p>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="mb-5 rounded-2xl border border-emerald-500/30 bg-[#091c15]/75 p-4">
        <div className="relative mx-auto mb-3 flex h-[195px] w-[210px] flex-col items-center justify-end">
          <div
            aria-hidden="true"
            className={`absolute top-0 z-[5] text-[26px] transition-all duration-300 ${
              allReady
                ? 'scale-125 drop-shadow-[0_0_16px_rgba(255,229,153,0.95)]'
                : 'drop-shadow-[0_0_6px_rgba(255,229,153,0.45)]'
            }`}
          >
            ⭐
          </div>
          <div
            className="absolute left-1/2 top-[22px] z-[3] h-0 w-0 -translate-x-1/2"
            style={{
              borderStyle: 'solid',
              borderWidth: '0 46px 56px 46px',
              borderColor: 'transparent transparent #2d6a4f transparent',
            }}
          />
          <div
            className="absolute left-1/2 top-[56px] z-[2] h-0 w-0 -translate-x-1/2"
            style={{
              borderStyle: 'solid',
              borderWidth: '0 64px 68px 64px',
              borderColor: 'transparent transparent #1f5c41 transparent',
            }}
          />
          <div
            className="absolute left-1/2 top-[94px] z-[1] h-0 w-0 -translate-x-1/2"
            style={{
              borderStyle: 'solid',
              borderWidth: '0 84px 76px 84px',
              borderColor: 'transparent transparent #14452f transparent',
            }}
          />
          <div className="z-0 h-[26px] w-[26px] rounded-[3px] bg-[#6c432b]" />

          {TREE_LIGHTS.map((light, index) => {
            const isOn = index < litLightsCount
            return (
              <span
                key={light.id}
                className={`k08-tree-light absolute z-[6] h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300 ${
                  isOn
                    ? 'on'
                    : 'border border-white/25 bg-white/18'
                }`}
                style={
                  {
                    top: light.top,
                    left: light.left,
                    '--light-color': light.color,
                  } as CSSProperties
                }
                title={isOn ? 'Hazır hediye' : 'Bekleniyor'}
              />
            )
          })}
        </div>

        <div className="rounded-xl bg-[#102a20]/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span>Grup İlerlemesi</span>
            <strong className="text-amber-200">
              {progress.wrapped_count} / {progress.total_members} Hediye Hazır (%{ratio})
            </strong>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#52b788] via-[#ffe599] to-[#b5171e] transition-all duration-500"
              style={{ width: `${ratio}%` }}
            />
          </div>
          <p className="mt-2.5 text-[11px] leading-snug text-emerald-100/80">
            Gizlilik kuralı gereği diğer üyelerin bireysel hazırlık durumları gösterilmez;
            yalnızca toplam hazır (paketlenen) hediye sayısı paylaşılır.
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-amber-200">Benim Durumum</h3>
          {justSaved && (
            <span className="rounded-lg bg-emerald-900/60 px-2 py-0.5 text-xs font-bold text-emerald-200">
              Kaydedildi ✓
            </span>
          )}
        </div>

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
                  ? 'border-amber-200 bg-gradient-to-r from-red-900/45 to-emerald-900/50 text-white shadow-md'
                  : 'border-emerald-500/30 bg-[#091c15]/65 text-slate-200 hover:border-amber-200/50'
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
              <p className="mt-0.5 text-xs text-slate-300/80">{opt.description}</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
