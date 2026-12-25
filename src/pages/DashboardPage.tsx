import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calendar, Plus, Ticket, Users } from 'lucide-react'
import { EmptyState, LoadingState } from '../components/StateViews'
import { getCurrentUser, getUserGroups } from '../lib/groupService'
import type { Group } from '../types'

export function DashboardPage() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const user = getCurrentUser()
    if (!user) {
      navigate('/login?redirect=/dashboard', { replace: true })
      return
    }
    setGroups(getUserGroups(user.id))
    setLoading(false)
  }, [navigate])

  if (loading) {
    return <LoadingState message="Grupların yükleniyor..." />
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Gruplarım
          </h1>
          <p className="text-sm text-emerald-100/70 mt-1">
            Katıldığın veya oluşturduğun yılbaşı çekiliş grupları.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/join"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-pine-800 hover:bg-pine-800/80 border border-emerald-700/60 text-emerald-50 text-sm font-semibold transition"
          >
            <Ticket className="w-4 h-4 text-amber-400" />
            Davet Koduyla Katıl
          </Link>
          <Link
            to="/groups/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold transition shadow-md shadow-red-950/40"
          >
            <Plus className="w-4 h-4" />
            Yeni Grup Oluştur
          </Link>
        </div>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title="Henüz bir grubun yok"
          description="Yeni bir yılbaşı çekiliş grubu oluşturabilir veya arkadaşının gönderdiği davet koduyla mevcut bir gruba katılabilirsin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groups.map((group) => (
            <Link
              key={group.id}
              to={`/groups/${group.id}`}
              className="group rounded-2xl border border-emerald-800/60 bg-pine-900/75 hover:border-amber-400/50 p-5 transition space-y-4 block"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white group-hover:text-amber-300 transition">
                    {group.name}
                  </h2>
                  <span className="inline-block mt-1 text-xs font-mono px-2.5 py-0.5 rounded-md bg-pine-950 border border-emerald-800 text-amber-300">
                    Kod: {group.inviteCode}
                  </span>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">
                  {group.budget}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-emerald-100/75 pt-2 border-t border-emerald-800/50">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-400" />
                  {group.participants.length} Katılımcı
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  Hediye Günü: {group.eventDate}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}