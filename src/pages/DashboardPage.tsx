import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Calendar, Crown, Gift, KeyRound, Plus, Wallet } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getMyGroups } from '../lib/groupService'
import type { Group, GroupStatus } from '../types'

const STATUS_LABELS: Record<GroupStatus, { label: string; cls: string }> = {
  lobby: { label: 'Hazırlık', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  drawn: { label: 'Çekiliş Yapıldı', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  guessing: { label: 'Tahmin Aşaması', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  revealed: { label: 'Açıklandı', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
}

export function DashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadGroups = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMyGroups()
      setGroups(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gruplar yüklenemedi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) return
    let active = true
    getMyGroups().then((d) => { if (active) { setGroups(d); setError(null) } }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Gruplar yüklenemedi.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  if (authLoading) {
    return <div className="py-16 text-center text-emerald-200/70">Oturum kontrol ediliyor...</div>
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Gruplarım</h1>
          <p className="text-sm text-emerald-200/70 mt-1">
            Katıldığın veya kurduğun yılbaşı çekiliş grupları burada listelenir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/join"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-pine-900 hover:bg-pine-800 border border-emerald-800/80 text-emerald-100 text-sm font-medium transition"
          >
            <KeyRound className="w-4 h-4 text-amber-400" />
            Kodla Katıl
          </Link>
          <Link
            to="/groups/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" />
            Yeni Grup Kur
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-pine-900/60 border border-emerald-800/60 p-10 text-center text-emerald-200/70">
          Gruplar yükleniyor...
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-red-950/50 border border-red-500/40 p-6 text-center space-y-3">
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={loadGroups}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-medium cursor-pointer"
          >
            Tekrar Dene
          </button>
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-3xl bg-pine-900/60 border border-emerald-800/60 p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
            <Gift className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Henüz bir grubun yok</h2>
            <p className="text-sm text-emerald-200/70 mt-1">
              Arkadaşların için yeni bir çekiliş başlatabilir veya davet koduyla mevcut bir gruba katılabilirsin.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-1">
            <Link
              to="/groups/new"
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition"
            >
              İlk Grubunu Kur
            </Link>
            <Link
              to="/join"
              className="px-4 py-2.5 rounded-xl bg-pine-950 hover:bg-pine-800 border border-emerald-800 text-emerald-100 text-sm font-medium transition"
            >
              Davet Kodu Gir
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {groups.map((group) => {
            const st = STATUS_LABELS[group.status] ?? STATUS_LABELS.lobby
            const isOwner = group.owner_id === user.id
            return (
              <Link
                key={group.id}
                to={`/groups/${group.id}`}
                className="group rounded-3xl bg-pine-900/75 hover:bg-pine-900 border border-emerald-800/70 hover:border-amber-400/50 p-5 transition flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white group-hover:text-amber-300 transition">
                      {group.name}
                    </h2>
                    {isOwner && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                        <Crown className="w-3.5 h-3.5" />
                        Grup Kurucusu
                      </span>
                    )}
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full border ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-emerald-200/75 pt-2 border-t border-emerald-800/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    {new Date(group.gift_at).toLocaleDateString('tr-TR', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                  {group.budget !== null && (
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                      {group.budget} TL
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}