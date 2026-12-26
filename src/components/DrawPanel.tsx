import { useEffect, useState } from 'react'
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

export function DrawPanel({ groupId, status, isOwner, onStatusChange }: DrawPanelProps) {
  const [members, setMembers] = useState<GroupMember[]>([])
  const [exclusions, setExclusions] = useState<Exclusion[]>([])
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [isGiftOpened, setIsGiftOpened] = useState(false)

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Çekiliş başlatılamadı.')
    } finally {
      setLoading(false)
    }
  }

  if (status === 'lobby') {
    return (
      <section className="w-full max-w-lg rounded-2xl border border-red-900/50 bg-slate-900/80 p-6 text-white shadow-xl">
        <h2 className="text-xl font-bold text-amber-200 mb-2">Çekiliş Yönetimi</h2>
        <p className="text-sm text-slate-300 mb-4">
          Grupta şu an <strong>{members.length}</strong> üye var. Çekiliş için en az 3 kişi gerekir.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {isOwner ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-4">
              <h3 className="text-sm font-semibold text-emerald-300 mb-3">
                Yasaklı Eşleştirmeler (İki Yönlü)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                <select
                  value={user1}
                  onChange={(e) => setUser1(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  <option value="">1. Üye seç</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
                <select
                  value={user2}
                  onChange={(e) => setUser2(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                >
                  <option value="">2. Üye seç</option>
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
                className="w-full rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                Yasak Ekle
              </button>

              {exclusions.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {exclusions.map((ex) => (
                    <li
                      key={`${ex.user_a}-${ex.user_b}`}
                      className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-sm"
                    >
                      <span>
                        {getMemberName(ex.user_a)} ↔ {getMemberName(ex.user_b)}
                      </span>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleRemoveExclusion(ex.user_a, ex.user_b)}
                        className="text-xs font-semibold text-red-400 hover:text-red-300"
                      >
                        Kaldır
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleDrawNames}
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {loading ? 'Çekiliş Yapılıyor...' : 'Çekilişi Başlat'}
            </button>
          </div>
        ) : (
          <p className="rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm text-slate-300">
            Grup sahibinin çekilişi başlatması bekleniyor.
          </p>
        )}
      </section>
    )
  }

  return (
    <section className="w-full max-w-lg rounded-2xl border border-emerald-800/60 bg-slate-900/80 p-6 text-white shadow-xl text-center">
      <h2 className="text-xl font-bold text-amber-200 mb-2">Kime Çıktı?</h2>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      {!assignment ? (
        <p className="text-sm text-slate-300">Eşleşme bilgisi yükleniyor...</p>
      ) : !isGiftOpened ? (
        <button
          type="button"
          onClick={() => setIsGiftOpened(true)}
          className="mx-auto mt-2 flex flex-col items-center justify-center rounded-2xl border-2 border-amber-300/60 bg-gradient-to-br from-red-700 to-red-900 px-10 py-8 shadow-lg transition hover:scale-105"
        >
          <span className="text-5xl mb-2">🎁</span>
          <span className="text-sm font-bold text-amber-100">Hediye Kutusunu Aç</span>
        </button>
      ) : (
        <div className="mt-3 space-y-4 text-left">
          <div className="rounded-xl border border-amber-300/40 bg-slate-950/70 p-4 text-center">
            <span className="block text-xs text-slate-400">Hediye alacağın kişi</span>
            <strong className="mt-1 block text-2xl text-amber-200">
              {assignment.receiver_name}
            </strong>
          </div>

          <div className="rounded-xl border border-emerald-800/60 bg-slate-950/50 p-4">
            <h3 className="text-sm font-semibold text-emerald-300 mb-2">İstedikleri</h3>
            {assignment.wanted.length > 0 ? (
              <ul className="list-disc pl-5 text-sm text-slate-200 space-y-1">
                {assignment.wanted.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Henüz bir istek eklenmemiş.</p>
            )}
          </div>

          <div className="rounded-xl border border-red-900/60 bg-slate-950/50 p-4">
            <h3 className="text-sm font-semibold text-red-300 mb-2">İstemedikleri</h3>
            {assignment.unwanted.length > 0 ? (
              <ul className="list-disc pl-5 text-sm text-slate-200 space-y-1">
                {assignment.unwanted.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Henüz belirtilen bir madde yok.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
